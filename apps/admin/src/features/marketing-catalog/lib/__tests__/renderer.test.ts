import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PieceData, SpotlightData } from "../../types";
import type { RenderRequest, RenderResponse } from "../render.worker";

/**
 * A porta do desenho: workers quando dá, thread principal quando não dá.
 *
 * O desenho em si (`rasterize`) é dublado — precisa de WebAssembly. O que se
 * protege aqui é a rede de segurança (nenhuma falha do worker pode deixar o
 * dono sem a peça), a divisão das páginas entre os workers e o caminho das
 * sombras pintadas uma vez (09/12/2026).
 */

const mocks = vi.hoisted(() => ({ rasterize: vi.fn(), warmUp: vi.fn() }));

vi.mock("../rasterize", () => ({ rasterize: mocks.rasterize, warmUp: mocks.warmUp }));

const { preloadRenderer, renderPiece, renderSpotlight, resetRendererForTests } = await import("../renderer");
/** Deixa as promessas encadeadas da porta (resposta → guardar → repassar) terminarem. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const DATA = { title: "Destaques", cards: [] } as unknown as PieceData;
const HERE = { data: new Uint8ClampedArray(4), width: 1, height: 1 };
const FROM_WORKER = { data: new Uint8ClampedArray(8), width: 2, height: 1 };

/** Um worker de mentira: guarda o que recebeu e deixa o teste responder. */
class FakeWorker {
  static instances: FakeWorker[] = [];
  static failToStart = false;
  /** Quantos sobem antes de o navegador recusar o próximo. */
  static startLimit = Infinity;

  onmessage: ((event: MessageEvent<RenderResponse>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  received: RenderRequest[] = [];
  terminated = false;

  constructor() {
    if (FakeWorker.failToStart) throw new Error("worker de módulo não suportado");
    if (FakeWorker.instances.length >= FakeWorker.startLimit)
      throw new Error("sem memória para outro worker");
    FakeWorker.instances.push(this);
  }

  postMessage(message: RenderRequest) {
    this.received.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  reply(response: RenderResponse) {
    this.onmessage?.({ data: response } as MessageEvent<RenderResponse>);
  }
}

const lastWorker = () => FakeWorker.instances.at(-1)!;

/** Os pedidos de desenho que um worker recebeu (sem aquecer nem guardar sombra). */
const rendersOf = (worker: FakeWorker) =>
  worker.received.filter(
    (message): message is Extract<RenderRequest, { kind: "render" }> => message.kind === "render",
  );

/** Responde a todos os desenhos pendentes do worker, com os pixels de worker. */
function replyAll(worker: FakeWorker, extra: Partial<Extract<RenderResponse, { ok: true }>> = {}) {
  for (const request of rendersOf(worker))
    worker.reply({ id: request.id, ok: true, pixels: FROM_WORKER, ...extra });
}

const cores = (count: number | undefined) => vi.stubGlobal("navigator", { hardwareConcurrency: count });

describe("renderPiece", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.failToStart = false;
    FakeWorker.startLimit = Infinity;
    vi.stubGlobal("Worker", FakeWorker);
    cores(8);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.rasterize.mockResolvedValue(HERE);
    mocks.warmUp.mockResolvedValue(undefined);
    resetRendererForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("manda a peça para o worker e devolve os pixels que ele responder", async () => {
    const pending = renderPiece("story", DATA);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(1));

    const request = lastWorker().received[0];
    expect(request).toMatchObject({
      kind: "render",
      drawing: { template: "catalog", piece: "story", data: DATA },
    });
    lastWorker().reply({ id: request.id, ok: true, pixels: FROM_WORKER });

    await expect(pending).resolves.toBe(FROM_WORKER);
    expect(mocks.rasterize).not.toHaveBeenCalled();
  });

  it("com dois núcleos, um worker só serve as peças seguintes, e cada resposta volta para o pedido dela", async () => {
    cores(2);
    const first = renderPiece("page", DATA);
    const second = renderPiece("page", DATA);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(2));
    const [a, b] = lastWorker().received;

    // Respostas fora de ordem.
    lastWorker().reply({ id: b.id, ok: true, pixels: FROM_WORKER });
    lastWorker().reply({ id: a.id, ok: true, pixels: HERE });

    await expect(first).resolves.toBe(HERE);
    await expect(second).resolves.toBe(FROM_WORKER);
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("com o primeiro worker ocupado, a página seguinte sobe outro — até um a menos que os núcleos, no máximo 3", async () => {
    const pages = [1, 2, 3, 4].map(() => renderPiece("page", DATA));

    expect(FakeWorker.instances).toHaveLength(3);
    // A quarta entra na fila do primeiro: todos têm uma, e o empate fica com ele.
    expect(FakeWorker.instances.map((worker) => rendersOf(worker).length)).toEqual([2, 1, 1]);

    FakeWorker.instances.forEach((worker) => replyAll(worker));
    await expect(Promise.all(pages)).resolves.toEqual([FROM_WORKER, FROM_WORKER, FROM_WORKER, FROM_WORKER]);
    expect(mocks.rasterize).not.toHaveBeenCalled();
  });

  it("com quatro núcleos, no máximo três workers; sem saber os núcleos, um só, como antes", () => {
    cores(4);
    [1, 2, 3, 4, 5].forEach(() => void renderPiece("page", DATA));
    expect(FakeWorker.instances).toHaveLength(3);

    resetRendererForTests();
    FakeWorker.instances = [];
    cores(undefined);
    [1, 2, 3].forEach(() => void renderPiece("page", DATA));
    expect(FakeWorker.instances).toHaveLength(1);
  });

  it("o worker que ficou livre recebe a peça seguinte, sem subir outro", async () => {
    const first = renderPiece("story", DATA);
    replyAll(lastWorker());
    await first;

    void renderPiece("story", DATA);

    expect(FakeWorker.instances).toHaveLength(1);
    expect(rendersOf(lastWorker())).toHaveLength(2);
  });

  it("navegador que recusa um worker a mais: as páginas seguem com o que subiu", async () => {
    FakeWorker.startLimit = 1;
    const pages = [1, 2, 3].map(() => renderPiece("page", DATA));

    expect(FakeWorker.instances).toHaveLength(1);
    expect(rendersOf(lastWorker())).toHaveLength(3);
    replyAll(lastWorker());
    await expect(Promise.all(pages)).resolves.toHaveLength(3);
    expect(mocks.rasterize).not.toHaveBeenCalled();
  });

  it("um worker que quebra derruba todos: as páginas em andamento saem pela thread principal", async () => {
    const pages = [1, 2].map(() => renderPiece("page", DATA));
    const [healthy, broken] = FakeWorker.instances;

    broken.onerror?.();

    await expect(Promise.all(pages)).resolves.toEqual([HERE, HERE]);
    expect(healthy.terminated).toBe(true);
    expect(broken.terminated).toBe(true);
    await expect(renderPiece("page", DATA)).resolves.toBe(HERE);
    expect(FakeWorker.instances).toHaveLength(2);
  });

  it("sem Worker no navegador, desenha na thread principal", async () => {
    vi.stubGlobal("Worker", undefined);

    await expect(renderPiece("feed", DATA)).resolves.toBe(HERE);
    expect(mocks.rasterize).toHaveBeenCalledWith({ template: "catalog", piece: "feed", data: DATA });
  });

  it("worker que não sobe (navegador antigo): desenha na thread principal, sem tentar de novo", async () => {
    FakeWorker.failToStart = true;

    await expect(renderPiece("story", DATA)).resolves.toBe(HERE);
    await expect(renderPiece("story", DATA)).resolves.toBe(HERE);

    expect(mocks.rasterize).toHaveBeenCalledTimes(2);
  });

  it("erro do desenho dentro do worker: a mesma peça é desenhada na thread principal", async () => {
    const pending = renderPiece("story", DATA);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(1));

    lastWorker().reply({ id: lastWorker().received[0].id, ok: false, message: "wasm não carregou" });

    await expect(pending).resolves.toBe(HERE);
    expect(console.warn).toHaveBeenCalled();
  });

  it("worker que quebra no meio: quem esperava é atendido na thread principal, e ele não é mais usado", async () => {
    const pending = renderPiece("story", DATA);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(1));
    const broken = lastWorker();

    broken.onerror?.();

    await expect(pending).resolves.toBe(HERE);
    expect(broken.terminated).toBe(true);

    await expect(renderPiece("story", DATA)).resolves.toBe(HERE);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(broken.received).toHaveLength(1);
  });

  it("o banner de destaque vai ao mesmo worker, dizendo qual molde desenhar", async () => {
    const spotlight = { kind: "restock", title: "Reposição" } as unknown as SpotlightData;
    const pending = renderSpotlight("feed", spotlight);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(1));

    const request = lastWorker().received[0];
    expect(request).toMatchObject({
      kind: "render",
      drawing: { template: "spotlight", piece: "feed", data: spotlight },
    });
    lastWorker().reply({ id: request.id, ok: true, pixels: FROM_WORKER });

    await expect(pending).resolves.toBe(FROM_WORKER);
  });

  it("sem worker, o banner de destaque também sai pela thread principal", async () => {
    vi.stubGlobal("Worker", undefined);
    const spotlight = { kind: "new" } as unknown as SpotlightData;

    await expect(renderSpotlight("story", spotlight)).resolves.toBe(HERE);
    expect(mocks.rasterize).toHaveBeenCalledWith({ template: "spotlight", piece: "story", data: spotlight });
  });

  it("se o desenho falha também na thread principal, o erro chega a quem chamou", async () => {
    vi.stubGlobal("Worker", undefined);
    mocks.rasterize.mockRejectedValue(new Error("molde inválido"));

    await expect(renderPiece("story", DATA)).rejects.toThrow("molde inválido");
  });
});

describe("sombras pintadas uma vez", () => {
  const STORY_9 = {
    title: "Destaques",
    cards: Array.from({ length: 9 }, (_, id) => ({ productGroupId: id })),
  };
  const story = STORY_9 as unknown as PieceData;
  const prepareRequests = (worker: FakeWorker) =>
    worker.received.filter((message) => message.kind === "prepareShadows");

  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.failToStart = false;
    FakeWorker.startLimit = Infinity;
    vi.stubGlobal("Worker", FakeWorker);
    cores(8);
    resetRendererForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("peça que saiu com sombra no desfoque pede que um worker as pinte, e as pintadas chegam aos outros", async () => {
    const pages = [renderPiece("story", story), renderPiece("story", story)];
    const [painter, other] = FakeWorker.instances;

    replyAll(painter, { missingShadows: 10 });
    await pages[0];

    // Quem fica com a pintura é o de fila menor: o que acabou de responder.
    const [prepare] = prepareRequests(painter);
    expect(prepare).toMatchObject({
      kind: "prepareShadows",
      drawing: { template: "catalog", piece: "story", data: story },
    });
    expect(prepareRequests(other)).toEqual([]);

    painter.reply({
      id: (prepare as RenderRequest & { id: number }).id,
      ok: true,
      shadows: [["painel", "data:png"]],
    });

    await vi.waitFor(() =>
      expect(other.received).toContainEqual({ kind: "storeShadows", shadows: [["painel", "data:png"]] }),
    );
    // O que pintou já guardou as dele.
    expect(painter.received.filter((message) => message.kind === "storeShadows")).toEqual([]);
    replyAll(other);
    await pages[1];
  });

  it("o mesmo formato com a mesma quantidade é pintado uma vez só na sessão", async () => {
    for (let round = 0; round < 3; round++) {
      const piece = renderPiece("story", story);
      const worker = FakeWorker.instances[0];
      const request = rendersOf(worker).at(-1)!;
      worker.reply({ id: request.id, ok: true, pixels: FROM_WORKER, missingShadows: 10 });
      await piece;
    }

    expect(FakeWorker.instances.flatMap(prepareRequests)).toHaveLength(1);
  });

  it("peça sem sombra faltando (ou sem sombra, como a página do PDF) não pede pintura", async () => {
    const piece = renderPiece("page", DATA);
    replyAll(lastWorker(), { missingShadows: 0 });
    await piece;

    expect(prepareRequests(lastWorker())).toEqual([]);
  });

  it("o worker que sobe depois já nasce com as sombras da sessão", async () => {
    const piece = renderPiece("story", story);
    const first = lastWorker();
    replyAll(first, { missingShadows: 1 });
    await piece;
    const [prepare] = prepareRequests(first);
    first.reply({
      id: (prepare as RenderRequest & { id: number }).id,
      ok: true,
      shadows: [["card", "data:png"]],
    });
    await settle();

    // Duas páginas ao mesmo tempo: a segunda sobe outro worker.
    void renderPiece("page", DATA);
    await vi.waitFor(() => expect(first.received.length).toBeGreaterThan(2));
    void renderPiece("page", DATA);

    expect(FakeWorker.instances).toHaveLength(2);
    expect(lastWorker().received[0]).toEqual({ kind: "storeShadows", shadows: [["card", "data:png"]] });
  });

  it("pintura que falha não vira erro: as peças seguem pelo desfoque", async () => {
    const piece = renderPiece("story", story);
    replyAll(lastWorker(), { missingShadows: 3 });
    await expect(piece).resolves.toBe(FROM_WORKER);

    const [prepare] = prepareRequests(lastWorker());
    lastWorker().reply({
      id: (prepare as RenderRequest & { id: number }).id,
      ok: false,
      message: "sem memória",
    });

    const next = renderPiece("story", story);
    replyAll(lastWorker());
    await expect(next).resolves.toBe(FROM_WORKER);
  });
});

describe("preloadRenderer", () => {
  beforeEach(() => {
    FakeWorker.instances = [];
    FakeWorker.failToStart = false;
    FakeWorker.startLimit = Infinity;
    vi.stubGlobal("Worker", FakeWorker);
    cores(8);
    mocks.warmUp.mockResolvedValue(undefined);
    resetRendererForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("aquece o worker, e a primeira peça usa o MESMO worker", async () => {
    preloadRenderer();
    expect(lastWorker().received[0]).toMatchObject({ kind: "warm" });

    void renderPiece("story", DATA);
    await vi.waitFor(() => expect(lastWorker().received).toHaveLength(2));

    expect(FakeWorker.instances).toHaveLength(1);
    expect(mocks.warmUp).not.toHaveBeenCalled();
  });

  it("para o PDF, sobe os workers das páginas já, cada um aquecendo — até o teto", () => {
    preloadRenderer({ workers: 5 });

    expect(FakeWorker.instances).toHaveLength(3);
    for (const worker of FakeWorker.instances)
      expect(worker.received).toEqual([expect.objectContaining({ kind: "warm" })]);
  });

  it("com a peça de amostra do banner, pede a pintura das sombras dela antes do primeiro Gerar", () => {
    const sample = { template: "catalog", piece: "story", data: DATA } as const;

    preloadRenderer({ shadowsFor: sample });

    expect(FakeWorker.instances).toHaveLength(1);
    expect(lastWorker().received.map((message) => message.kind)).toEqual(["warm", "prepareShadows"]);
    expect(lastWorker().received[1]).toMatchObject({ drawing: sample });
  });

  it("sem worker, aquece a thread principal — e falha de rede aqui não vira erro solto", async () => {
    vi.stubGlobal("Worker", undefined);
    mocks.warmUp.mockRejectedValue(new Error("sem rede"));

    expect(() => preloadRenderer()).not.toThrow();
    await vi.waitFor(() => expect(mocks.warmUp).toHaveBeenCalledTimes(1));
  });
});
