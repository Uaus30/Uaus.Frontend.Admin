import type { PieceKind } from "../template/geometry";
import type { PieceData, SpotlightData, SpotlightFormat } from "../types";
import type { Drawing, RenderedPixels } from "./rasterize";
import type { RenderJob, RenderRequest, RenderResponse } from "./render.worker";

/**
 * A porta do desenho: manda a peça para um worker e devolve os pixels.
 *
 * **O worker é o caminho normal; a thread principal é a rede de segurança.** Se
 * o worker não sobe (navegador antigo, sem worker de módulo) ou falha no meio,
 * a mesma peça é desenhada aqui, pelo mesmo código (`rasterize.ts`). A tela
 * trava durante o desenho, como travava antes do worker — mas o arquivo sai.
 * Devolver só a mensagem de erro deixaria o dono sem a peça por um problema
 * que não é dele.
 *
 * **Vários workers (09/12/2026).** O catálogo em PDF são cinco páginas, e uma
 * por vez eram cinco desenhos em fila. Com o primeiro worker ocupado, a página
 * seguinte sobe outro, até um a menos que os núcleos do aparelho e no máximo
 * `MAX_WORKERS`: cada worker carrega o próprio WebAssembly, e no celular a
 * memória conta. O banner é uma peça só e fica no primeiro worker.
 *
 * **As sombras pintadas uma vez (`shadows.ts`).** A peça que sai com sombra
 * ainda não pintada pede, depois de pronta, que um worker as pinte; a porta
 * repassa o resultado a todos, e o worker que subir depois nasce com elas.
 */

const MAX_WORKERS = 3;

interface PoolMember {
  worker: Worker;
  /** Peças pedidas e ainda sem resposta. Aquecer e pintar sombra não contam: não seguram peça nenhuma. */
  renders: number;
}

type Answer = Extract<RenderResponse, { ok: true }>;

interface PendingJob {
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
}

/** `undefined` = ainda não tentou subir; `null` = não tem ou morreu. */
let pool: PoolMember[] | null | undefined;
/** O navegador recusou um worker a mais: o desenho segue com os que já subiram. */
let poolIsFull = false;
let lastId = 0;
const pending = new Map<number, PendingJob>();
/** Todas as sombras pintadas na sessão. */
const shadows = new Map<string, string>();
/** Formato e quantidade de produtos cujas sombras já foram pedidas. */
const preparedLayouts = new Set<string>();

/** Um núcleo fica para a tela. Sem a informação, um worker só, como antes de 09/12/2026. */
function poolLimit(): number {
  const cores = typeof navigator === "undefined" ? 0 : navigator.hardwareConcurrency || 0;
  return Math.max(1, Math.min(MAX_WORKERS, cores - 1));
}

/** Desiste dos workers e devolve o erro a quem estava esperando por eles. */
function abandonPool(reason: string): void {
  for (const member of pool ?? []) member.worker.terminate();
  pool = null;
  // Fica registrado no console: daqui em diante o desenho é na thread
  // principal, e sem o aviso ninguém saberia por que a tela voltou a travar.
  console.warn(`Catálogo: ${reason} O desenho passa para a thread principal.`);

  const jobs = [...pending.values()];
  pending.clear();
  for (const job of jobs) job.reject(new Error(reason));
}

/** Sobe mais um worker, já com as sombras da sessão. `null` se o navegador recusar. */
function spawn(members: PoolMember[]): PoolMember | null {
  try {
    const worker = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module" });

    worker.onmessage = (event: MessageEvent<RenderResponse>) => {
      const response = event.data;
      const job = pending.get(response.id);
      if (!job) return;

      pending.delete(response.id);
      if (response.ok) job.resolve(response);
      else job.reject(new Error(response.message));
    };
    // `error` sem resposta é o worker que não carregou ou quebrou fora de um
    // pedido: ninguém mais vai responder, então não adianta esperar. Um que
    // quebra derruba todos — o que vale para um navegador vale para os outros.
    worker.onerror = () => abandonPool("Um worker de desenho parou.");
    worker.onmessageerror = () => abandonPool("Um worker de desenho devolveu uma resposta ilegível.");

    if (shadows.size > 0) {
      worker.postMessage({ kind: "storeShadows", shadows: [...shadows] } satisfies RenderRequest);
    }

    const member = { worker, renders: 0 };
    members.push(member);
    return member;
  } catch {
    poolIsFull = true;
    return null;
  }
}

function getPool(): PoolMember[] | null {
  if (pool !== undefined) return pool;
  if (typeof Worker === "undefined") {
    pool = null;
    return pool;
  }

  const members: PoolMember[] = [];
  pool = spawn(members) ? members : null;
  return pool;
}

/** O worker livre; com todos ocupados, um novo (até o teto) ou o de fila menor. */
function pickWorker(): PoolMember | null {
  const members = getPool();
  if (!members) return null;

  const idle = members.find((member) => member.renders === 0);
  if (idle) return idle;
  if (!poolIsFull && members.length < poolLimit()) {
    const created = spawn(members);
    if (created) return created;
  }
  return members.reduce((best, member) => (member.renders < best.renders ? member : best));
}

function ask(member: PoolMember, job: RenderJob): Promise<Answer> {
  const isRender = job.kind === "render";
  if (isRender) member.renders += 1;

  return new Promise<Answer>((resolve, reject) => {
    const id = ++lastId;
    pending.set(id, { resolve, reject });
    member.worker.postMessage({ ...job, id } satisfies RenderRequest);
  }).finally(() => {
    if (isRender) member.renders -= 1;
  });
}

/** A sombra só depende de onde o painel e os cards ficam: do formato e da quantidade. */
function layoutOf(drawing: Drawing): string {
  return drawing.template === "catalog"
    ? `catalog:${drawing.piece}:${drawing.data.cards.length}`
    : `spotlight:${drawing.piece}`;
}

/**
 * Pede a um worker as sombras desta peça e repassa as que ele pintar aos
 * outros. Uma vez por formato e quantidade na sessão; a thread principal não
 * pinta (travaria a tela por uma peça que talvez nem venha).
 */
function prepareShadowsFor(drawing: Drawing): void {
  const members = getPool();
  const layout = layoutOf(drawing);
  if (!members || preparedLayouts.has(layout)) return;
  preparedLayouts.add(layout);

  // O de menos peças na fila: pintar sombra devolve a vez entre uma e outra,
  // e não segura a peça que chegar depois.
  const painter = members.reduce((best, member) => (member.renders < best.renders ? member : best));
  void ask(painter, { kind: "prepareShadows", drawing })
    .then(({ shadows: painted = [] }) => {
      if (painted.length === 0) return;
      for (const [key, image] of painted) shadows.set(key, image);
      for (const member of pool ?? []) {
        if (member !== painter) {
          member.worker.postMessage({ kind: "storeShadows", shadows: painted } satisfies RenderRequest);
        }
      }
    })
    // Sem as sombras pintadas, a peça sai pelo desfoque, como antes: nada a avisar.
    .catch(() => undefined);
}

/**
 * O desenho da thread principal, carregado uma vez. Com vários workers, a
 * quebra de um manda várias páginas para cá ao mesmo tempo: uma promessa só
 * (o `import()` simultâneo do mesmo módulo escapava até do dublê dos testes).
 */
let localRasterizer: Promise<typeof import("./rasterize")> | null = null;
const loadLocalRasterizer = () =>
  (localRasterizer ??= import("./rasterize").catch((error: unknown) => {
    // Falhou por rede? A próxima tentativa precisa poder baixar de novo.
    localRasterizer = null;
    throw error;
  }));

/** O mesmo desenho, na thread principal. */
async function renderHere(drawing: Drawing): Promise<RenderedPixels> {
  const { rasterize } = await loadLocalRasterizer();
  return rasterize(drawing);
}

async function render(drawing: Drawing): Promise<RenderedPixels> {
  const member = pickWorker();

  if (member) {
    try {
      const { pixels, missingShadows } = await ask(member, { kind: "render", drawing });
      if (pixels) {
        if (missingShadows) prepareShadowsFor(drawing);
        return pixels;
      }
    } catch (error) {
      console.warn("Catálogo: o worker de desenho falhou nesta peça; desenhando na thread principal.", error);
    }
  }

  return renderHere(drawing);
}

/** Desenha uma peça (ou uma página do catálogo) e devolve os pixels. */
export function renderPiece(kind: PieceKind, data: PieceData): Promise<RenderedPixels> {
  return render({ template: "catalog", piece: kind, data });
}

/** Desenha um banner de destaque (04/11/2026), pelos mesmos workers e a mesma rede de segurança. */
export function renderSpotlight(format: SpotlightFormat, data: SpotlightData): Promise<RenderedPixels> {
  return render({ template: "spotlight", piece: format, data });
}

export interface PreloadOptions {
  /** Quantos workers subir já: o PDF desenha as páginas em paralelo. */
  workers?: number;
  /** Uma peça de amostra: as sombras dela são pintadas antes do primeiro "Gerar". */
  shadowsFor?: Drawing;
}

/**
 * Adianta o download do renderizador e das fontes enquanto a pessoa ainda lê a
 * tela — e, com `shadowsFor`, a pintura das sombras do formato escolhido.
 *
 * São ~1,1 MB comprimidos na primeira vez (depois o navegador guarda): baixados
 * só no toque em "Gerar", eles seriam espera com o botão já apertado. Falha
 * aqui é silenciosa de propósito — quem mostra o erro é a geração de verdade.
 */
export function preloadRenderer({ workers = 1, shadowsFor }: PreloadOptions = {}): void {
  const members = getPool();
  if (!members) {
    void loadLocalRasterizer()
      .then((module) => module.warmUp())
      .catch(() => undefined);
    return;
  }

  while (!poolIsFull && members.length < Math.min(workers, poolLimit())) {
    if (!spawn(members)) break;
  }
  for (const member of members) void ask(member, { kind: "warm" }).catch(() => undefined);
  if (shadowsFor) prepareShadowsFor(shadowsFor);
}

/** Só para os testes: volta ao estado de "ainda não tentou subir o worker". */
export function resetRendererForTests(): void {
  for (const member of pool ?? []) member.worker.terminate();
  pool = undefined;
  poolIsFull = false;
  pending.clear();
  shadows.clear();
  preparedLayouts.clear();
}
