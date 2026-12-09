import { prepareShadows, rasterizeWithShadows, warmUp, type Drawing, type RenderedPixels } from "./rasterize";

/**
 * O desenho da peça, fora da thread principal.
 *
 * O satori e o resvg ocupam o processador por 2 s num computador e por mais de
 * 5 s num celular. Na thread principal, a tela congelava durante esse tempo —
 * as "leves travadas" que o dono viu no celular em 03/10/2026 — e o catálogo
 * em PDF, que são cinco páginas, congelaria cinco vezes. Aqui o desenho corre
 * ao lado, e a tela segue respondendo e mostrando quantas páginas já saíram.
 *
 * Desde 09/12/2026 podem ser vários workers (`renderer.ts`), e cada um guarda as
 * sombras já pintadas (`shadows.ts`): as que ele mesmo pintou e as que a porta
 * repassa dos outros.
 */

/** Uma sombra pintada: a chave do trecho e o PNG. */
export type ShadowEntry = [key: string, image: string];

/**
 * O que se pede ao worker: aquecer (baixar bibliotecas e fontes), desenhar uma
 * peça, ou pintar as sombras de uma peça para as próximas saírem mais rápido.
 */
export type RenderJob =
  { kind: "warm" } | { kind: "render"; drawing: Drawing } | { kind: "prepareShadows"; drawing: Drawing };

/** Os pedidos com resposta levam um id; guardar sombras de outro worker não tem resposta. */
export type RenderRequest = (RenderJob & { id: number }) | { kind: "storeShadows"; shadows: ShadowEntry[] };

export type RenderResponse =
  | { id: number; ok: true; pixels?: RenderedPixels; missingShadows?: number; shadows?: ShadowEntry[] }
  | { id: number; ok: false; message: string };

/** O pedaço do escopo do worker que este arquivo usa (o tsconfig do admin só tem a lib do DOM). */
interface WorkerScope {
  onmessage: ((event: MessageEvent<RenderRequest>) => void) | null;
  postMessage(message: RenderResponse, transfer?: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;

/** As sombras que este worker já tem. Crescem pouco: uma por posição de card, por formato. */
const shadows = new Map<string, string>();

scope.onmessage = (event) => {
  const request = event.data;

  if (request.kind === "storeShadows") {
    for (const [key, image] of request.shadows) shadows.set(key, image);
    return;
  }

  void (async () => {
    try {
      if (request.kind === "warm") {
        await warmUp();
        scope.postMessage({ id: request.id, ok: true });
        return;
      }

      if (request.kind === "prepareShadows") {
        scope.postMessage({
          id: request.id,
          ok: true,
          shadows: await prepareShadows(request.drawing, shadows),
        });
        return;
      }

      const { pixels, missingShadows } = await rasterizeWithShadows(request.drawing, shadows);
      // O buffer é TRANSFERIDO, não copiado: são 8 MB num banner e 10 MB numa página.
      scope.postMessage({ id: request.id, ok: true, pixels, missingShadows }, [pixels.data.buffer]);
    } catch (error) {
      scope.postMessage({
        id: request.id,
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  })();
};
