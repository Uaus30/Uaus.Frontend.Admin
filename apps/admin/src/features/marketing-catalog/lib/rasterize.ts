import { createElement, type ReactElement } from "react";
import resvgWasmUrl from "@resvg/resvg-wasm/index_bg.wasm?url";
import { CatalogPiece } from "../template/CatalogPiece";
import { PIECE_SPECS, type PieceKind } from "../template/geometry";
import { SpotlightPiece } from "../template/SpotlightPiece";
import { SPOTLIGHT_SPECS } from "../template/spotlightGeometry";
import type { PieceData, SpotlightData, SpotlightFormat } from "../types";
import { loadCatalogFonts } from "./fonts";
import { applyShadowImages, findShadows, paintShadow, type ShadowImages } from "./shadows";

/**
 * O que desenhar: uma peça do catálogo (ou uma página do PDF), ou um banner de
 * destaque (04/11/2026). Viaja pelo `postMessage` — por isso leva o NOME das
 * medidas, e não as medidas, que têm função.
 */
export type Drawing =
  | { template: "catalog"; piece: PieceKind; data: PieceData }
  | { template: "spotlight"; piece: SpotlightFormat; data: SpotlightData };

/** O molde e o tamanho de cada desenho. */
function prepare(drawing: Drawing): { element: ReactElement; width: number; height: number } {
  if (drawing.template === "spotlight") {
    const spec = SPOTLIGHT_SPECS[drawing.piece];
    return {
      element: createElement(SpotlightPiece, { spec, ...drawing.data }),
      width: spec.width,
      height: spec.height,
    };
  }

  const spec = PIECE_SPECS[drawing.piece];
  return {
    element: createElement(CatalogPiece, { spec, ...drawing.data }),
    width: spec.width,
    height: spec.height,
  };
}

/**
 * Do molde aos pixels.
 *
 * Dois passos, e nenhum deles usa o motor de desenho do aparelho: o satori
 * calcula o layout e transforma o molde em SVG (com o texto já convertido em
 * curvas, pela fonte embutida), e o resvg pinta o SVG em pixels. É por isso que
 * a peça sai IGUAL no Android, no iPhone e no computador — "fotografar a
 * página" (html2canvas e parentes) depende do navegador e falha no Safari.
 *
 * Este arquivo roda nos DOIS lados: dentro do worker (`render.worker.ts`), que
 * é o caminho normal, e na thread principal, quando o worker não sobe. Por isso
 * não toca em `document` nem em `window`: só `fetch` e WebAssembly.
 *
 * As duas bibliotecas entram por `import()` dinâmico: juntas passam de 2 MB, e
 * só quem gera uma peça paga por elas.
 */

/** A imagem pintada, em RGBA cru — o formato do `ImageData` do canvas. */
export interface RenderedPixels {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

let resvgReady: Promise<void> | null = null;

/** Inicializa o WebAssembly do resvg uma vez por sessão. */
async function ensureResvg(initWasm: (input: Promise<Response>) => Promise<void>): Promise<void> {
  resvgReady ??= initWasm(fetch(resvgWasmUrl));
  try {
    await resvgReady;
  } catch (error) {
    // Falhou por rede? A próxima tentativa precisa poder baixar de novo — sem
    // isto a promessa rejeitada ficaria guardada e o botão nunca mais funcionaria.
    resvgReady = null;
    throw error;
  }
}

/** As duas bibliotecas prontas para uso: baixadas e com o WebAssembly iniciado. */
async function loadLibraries() {
  const [{ default: satori }, { Resvg, initWasm }] = await Promise.all([
    import("satori"),
    import("@resvg/resvg-wasm"),
  ]);
  await ensureResvg(initWasm);
  return { satori, Resvg };
}

/** Baixa o que não depende da peça: as bibliotecas e as fontes. */
export async function warmUp(): Promise<void> {
  await Promise.all([loadLibraries(), loadCatalogFonts()]);
}

/** O SVG do satori, com o tamanho da peça. */
async function toSvg(drawing: Drawing) {
  const { element, width, height } = prepare(drawing);
  const [libraries, fonts] = await Promise.all([loadLibraries(), loadCatalogFonts()]);
  const svg = await libraries.satori(element, { width, height, fonts });
  return { svg, width, height, Resvg: libraries.Resvg };
}

const NO_SHADOWS: ShadowImages = new Map();

/** A peça desenhada, e quantas sombras saíram do desfoque por ainda não estarem prontas. */
export interface Rasterized {
  pixels: RenderedPixels;
  missingShadows: number;
}

/**
 * Desenha uma peça e devolve os pixels.
 *
 * Pixels, e não PNG: o arquivo final é JPEG, e pedir o PNG ao resvg para
 * decodificá-lo logo depois custava 1,6 s dos 3 s da geração (medido em
 * 03/10/2026, num banner de 9 produtos). Os pixels vão direto para o canvas.
 *
 * As sombras já pintadas (`shadows.ts`) entram como imagem; as outras, como
 * desfoque. O resultado é o mesmo — só o tempo muda.
 */
export async function rasterizeWithShadows(drawing: Drawing, shadows: ShadowImages): Promise<Rasterized> {
  const { svg: drawn, width, height, Resvg } = await toSvg(drawing);
  const { svg, missing } = applyShadowImages(drawn, findShadows(drawn, width, height), shadows);

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    // O texto já chegou em curvas: procurar fonte do sistema seria trabalho à toa.
    font: { loadSystemFonts: false },
  });
  const image = resvg.render();
  try {
    // Cópia: os bytes originais moram na memória do WebAssembly, liberada abaixo.
    return {
      pixels: { data: new Uint8ClampedArray(image.pixels), width: image.width, height: image.height },
      missingShadows: missing.length,
    };
  } finally {
    // Memória do WebAssembly não é coletada sozinha.
    image.free();
    resvg.free();
  }
}

/** Desenha sem sombra guardada: é o caminho da thread principal, que não guarda nenhuma. */
export async function rasterize(drawing: Drawing): Promise<RenderedPixels> {
  return (await rasterizeWithShadows(drawing, NO_SHADOWS)).pixels;
}

/** Devolve a vez ao laço de eventos: um pedido de peça que chegou passa na frente. */
const yieldToEvents = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Pinta as sombras desta peça que ainda não estão em `cache`, guarda cada uma
 * lá assim que fica pronta e devolve as novas, como `[chave, PNG]`.
 *
 * Roda no worker. Uma sombra por vez, devolvendo a vez entre elas: a peça que a
 * pessoa pediu espera no máximo a sombra que estiver no meio (a do painel, a
 * maior, vai primeiro) e já sai com as que ficaram prontas.
 */
export async function prepareShadows(
  drawing: Drawing,
  cache: Map<string, string>,
): Promise<Array<[string, string]>> {
  const { svg, width, height, Resvg } = await toSvg(drawing);
  const fragments = findShadows(svg, width, height)
    .filter((fragment, index, all) => all.findIndex((other) => other.key === fragment.key) === index)
    .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);

  const painted: Array<[string, string]> = [];
  for (const fragment of fragments) {
    await yieldToEvents();
    // Conferido depois da pausa: nela pode ter chegado a mesma sombra, pintada por outro worker.
    if (cache.has(fragment.key)) continue;
    const image = paintShadow(Resvg, fragment, width, height);
    cache.set(fragment.key, image);
    painted.push([fragment.key, image]);
  }
  return painted;
}
