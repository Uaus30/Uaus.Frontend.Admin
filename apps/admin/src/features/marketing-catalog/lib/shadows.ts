import type { Resvg } from "@resvg/resvg-wasm";

/**
 * Sombra esfumada pintada UMA vez e reaproveitada como imagem (09/12/2026).
 *
 * O desfoque é o que mais pesa no desenho: medido num computador, o banner 9:16
 * de 9 produtos levava 1.545 ms no resvg, e 400 ms com as sombras do painel e
 * dos cards trocadas por imagem; o 4:5 de 6, 1.175 ms e 347 ms. E a sombra NÃO
 * depende do que a peça mostra: o painel e os cards ficam no mesmo lugar para
 * o mesmo formato e a mesma quantidade de produtos.
 *
 * Então o trecho da sombra no SVG do satori (máscara + filtro + forma) é pintado
 * sozinho, na mesma tela e na mesma posição, e recortado na caixa do filtro. Nas
 * peças seguintes, o trecho idêntico vira um `<image>` com esse recorte, e o
 * resultado é o MESMO pixel a pixel (`shadows.render.test.tsx` confere). Trecho
 * que este arquivo não reconhece fica como está: o resvg pinta o desfoque como
 * antes — mais lento, nunca diferente.
 */

/** Uma sombra do SVG: o trecho exato, a chave que a identifica e a caixa onde ela pinta. */
export interface ShadowFragment {
  /** Onde o trecho começa no SVG e o texto dele, para trocar sem procurar de novo. */
  index: number;
  text: string;
  /** O trecho sem os ids do satori, mais o tamanho da tela: igual = mesma sombra, mesmos pixels. */
  key: string;
  box: { x: number; y: number; width: number; height: number };
}

/** Já pintadas: chave → PNG em data URL. */
export type ShadowImages = ReadonlyMap<string, string>;

/**
 * O `boxShadow` do satori: a máscara que tira a sombra de baixo da forma, o
 * filtro (desfoque, cor, composição) e o grupo com a forma. Os ids amarram as
 * três partes; o resto é exigido literal, para nada de fora entrar no trecho.
 */
const SHADOW_PATTERN = new RegExp(
  [
    '<mask id="(satori_ms-[\\w-]+)" maskUnits="userSpaceOnUse">((?:(?!</mask>)[^])*)</mask>',
    '<defs><filter id="(satori_s-[\\w-]+)"([^>]*)>((?:(?!</filter>)[^])*)</filter></defs>',
    '<g mask="url\\(#\\1\\)" filter="url\\(#\\3\\)" opacity="1">(<path [^>]*/>)</g>',
  ].join(""),
  "g",
);

/** Só a sombra simples: um desfoque, uma cor. Sombra dupla, com `spread` ou interna fica com o resvg. */
const SIMPLE_FILTER =
  /^<feGaussianBlur stdDeviation="[\d.]+" result="b"\/><feFlood flood-color="[^"]+" in="SourceGraphic" result="f"\/><feComposite in="f" in2="b" operator="in"\/>$/;

const number = (pattern: RegExp, text: string): number | null => {
  const match = pattern.exec(text);
  return match ? Number(match[1]) : null;
};

/**
 * A caixa do filtro, em pixels inteiros, com 1 px de folga e recortada na tela.
 *
 * A região do filtro é a da forma mais as margens em porcentagem do `<filter>`.
 * Folga maior que a região não muda nada (fora dela a imagem é transparente);
 * menor cortaria a sombra — daí o arredondamento para fora.
 */
function filterBox(filterAttributes: string, shape: string, width: number, height: number) {
  const fx = number(/ x="(-?[\d.]+)%"/, filterAttributes);
  const fy = number(/ y="(-?[\d.]+)%"/, filterAttributes);
  const fw = number(/ width="([\d.]+)%"/, filterAttributes);
  const fh = number(/ height="([\d.]+)%"/, filterAttributes);
  const sx = number(/ x="(-?[\d.]+)"/, shape);
  const sy = number(/ y="(-?[\d.]+)"/, shape);
  const sw = number(/ width="([\d.]+)"/, shape);
  const sh = number(/ height="([\d.]+)"/, shape);
  if ([fx, fy, fw, fh, sx, sy, sw, sh].some((value) => value === null || !Number.isFinite(value)))
    return null;

  const left = Math.max(0, Math.floor(sx! + (sw! * fx!) / 100) - 1);
  const top = Math.max(0, Math.floor(sy! + (sh! * fy!) / 100) - 1);
  const right = Math.min(width, Math.ceil(sx! + (sw! * (fx! + fw!)) / 100) + 1);
  const bottom = Math.min(height, Math.ceil(sy! + (sh! * (fy! + fh!)) / 100) + 1);
  if (right <= left || bottom <= top) return null;

  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** As sombras simples do SVG, na ordem em que aparecem. */
export function findShadows(svg: string, width: number, height: number): ShadowFragment[] {
  const found: ShadowFragment[] = [];

  for (const match of svg.matchAll(SHADOW_PATTERN)) {
    const [text, , , , filterAttributes, filterBody, shape] = match;
    if (!SIMPLE_FILTER.test(filterBody)) continue;

    const box = filterBox(filterAttributes, shape, width, height);
    if (!box) continue;

    const key = `${width}x${height}|${text.replace(/satori_m?s-[\w-]+/g, "id")}`;
    found.push({ index: match.index, text, key, box });
  }

  return found;
}

/**
 * Troca cada sombra já pintada pela imagem dela. Devolve o SVG e as que faltaram
 * — essas continuam como filtro, e o resvg as pinta do jeito de sempre.
 */
export function applyShadowImages(
  svg: string,
  fragments: readonly ShadowFragment[],
  images: ShadowImages,
): { svg: string; missing: ShadowFragment[] } {
  const missing: ShadowFragment[] = [];
  let result = "";
  let cursor = 0;

  for (const fragment of fragments) {
    const image = images.get(fragment.key);
    if (!image) {
      missing.push(fragment);
      continue;
    }
    const { x, y, width, height } = fragment.box;
    result += svg.slice(cursor, fragment.index);
    result += `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${image}"/>`;
    cursor = fragment.index + fragment.text.length;
  }

  return { svg: result + svg.slice(cursor), missing };
}

/**
 * A sombra sozinha, recortada na caixa dela.
 *
 * O trecho vai numa tela do tamanho da peça (o `<svg>` de dentro), no mesmo
 * lugar; o de fora só enquadra a caixa. Assim a máscara, a região do filtro e o
 * corte na borda da peça são os mesmos de quando ela é pintada dentro da peça.
 */
export function standaloneShadowSvg(fragment: ShadowFragment, width: number, height: number): string {
  const { x, y, width: boxWidth, height: boxHeight } = fragment.box;
  return (
    `<svg width="${boxWidth}" height="${boxHeight}" viewBox="${x} ${y} ${boxWidth} ${boxHeight}" ` +
    `xmlns="http://www.w3.org/2000/svg"><svg x="0" y="0" width="${width}" height="${height}">` +
    `${fragment.text}</svg></svg>`
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  // Em pedaços: `fromCharCode` com o array inteiro estoura a pilha a partir de ~100 KB.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

/** Pinta a sombra sozinha e devolve o PNG, pronto para o `<image>`. */
export function paintShadow(
  ResvgClass: typeof Resvg,
  fragment: ShadowFragment,
  width: number,
  height: number,
): string {
  const resvg = new ResvgClass(standaloneShadowSvg(fragment, width, height), {
    fitTo: { mode: "original" },
    font: { loadSystemFonts: false },
  });
  const image = resvg.render();
  try {
    return `data:image/png;base64,${toBase64(image.asPng())}`;
  } finally {
    image.free();
    resvg.free();
  }
}
