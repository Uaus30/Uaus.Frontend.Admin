// @vitest-environment node
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { CatalogPiece } from "../../template/CatalogPiece";
import { FEED, PAGE, STORY, type PieceSpec } from "../../template/geometry";
import { SpotlightPiece } from "../../template/SpotlightPiece";
import { SPOTLIGHT_FEED, SPOTLIGHT_STORY, type SpotlightSpec } from "../../template/spotlightGeometry";
import type { CatalogCard, PieceData } from "../../types";
import { samplePiece } from "../buildPiece";
import { applyShadowImages, findShadows, paintShadow } from "../shadows";

/**
 * A sombra pintada uma vez e reaproveitada (09/12/2026) não pode mudar a peça.
 *
 * Aqui o molde passa pelo satori e pelo resvg DE VERDADE, e a peça com as
 * sombras trocadas por imagem é comparada pixel a pixel com a peça pintada com o
 * desfoque, como era antes. Uma atualização do satori que mude o trecho da
 * sombra cai aqui — ou no "nenhuma sombra reconhecida", que é o caminho lento,
 * mas certo.
 */

const require = createRequire(import.meta.url);
const FONT_DIR = path.join(path.dirname(require.resolve("@fontsource/montserrat/package.json")), "files");
const ASSET_DIR = path.resolve(import.meta.dirname, "../../assets");

let fonts: Array<{ name: string; weight: 500; style: "normal"; data: Buffer }>;
let photo: string;
let header: string;
let footer: string;

const asset = async (file: string) =>
  `data:image/jpeg;base64,${(await readFile(path.join(ASSET_DIR, file))).toString("base64")}`;

beforeAll(async () => {
  await initWasm(readFile(require.resolve("@resvg/resvg-wasm/index_bg.wasm")));
  fonts = await Promise.all(
    [500, 600, 700, 800, 900].map(async (weight) => ({
      name: "Montserrat",
      weight: weight as 500,
      style: "normal" as const,
      data: await readFile(path.join(FONT_DIR, `montserrat-latin-${weight}-normal.woff`)),
    })),
  );
  // Uma foto de verdade no card: a arte do cabeçalho da página, que é um JPEG do repositório.
  [photo, header, footer] = await Promise.all([
    asset("page-header.jpg"),
    asset("story-header.jpg"),
    asset("story-footer.jpg"),
  ]);
}, 30_000);

function cards(count: number, name = "PRODUTO DE TESTE COM NOME QUE PASSA DE UMA LINHA"): CatalogCard[] {
  return Array.from({ length: count }, (_, index) => ({
    productGroupId: index + 1,
    name: `${name} ${index + 1}`,
    price: 19.9 + index,
    referencePrice: index === 0 ? 29.9 : undefined,
    hasPriceRange: index === 1,
    role: "regular" as const,
    badge: index === 0 ? ("offer" as const) : index === 2 ? ("new" as const) : undefined,
    photo,
  }));
}

function piece(count: number, overrides: Partial<PieceData> = {}): PieceData {
  return {
    title: "Super Novidades",
    cards: cards(count),
    store: {
      address: "Rua Paranaguá, 663 · Centro · Tapira-PR",
      whatsapp: "(44) 99136-5567",
      site: "uaus.com.br",
    },
    date: new Date("2026-12-09T15:00:00Z"),
    art: { header, footer },
    ...overrides,
  };
}

const catalogSvg = (spec: PieceSpec, data: PieceData) => svgOf(<CatalogPiece spec={spec} {...data} />, spec);

async function svgOf(element: ReactElement, spec: { width: number; height: number }): Promise<string> {
  return satori(element, { width: spec.width, height: spec.height, fonts });
}

function paint(svg: string, width: number): Uint8Array {
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } });
  const image = resvg.render();
  const pixels = new Uint8Array(image.pixels);
  image.free();
  resvg.free();
  return pixels;
}

/** Pinta com o desfoque e com as sombras em imagem; devolve quantos bytes diferem. */
function compare(svg: string, spec: { width: number; height: number }) {
  const fragments = findShadows(svg, spec.width, spec.height);
  const images = new Map(
    fragments.map((fragment) => [fragment.key, paintShadow(Resvg, fragment, spec.width, spec.height)]),
  );
  const replaced = applyShadowImages(svg, fragments, images);

  const before = paint(svg, spec.width);
  const after = paint(replaced.svg, spec.width);
  let differing = 0;
  for (let index = 0; index < before.length; index++) if (before[index] !== after[index]) differing++;

  return { shadows: fragments.length, missing: replaced.missing.length, svg: replaced.svg, differing };
}

describe("sombra pintada uma vez: a peça sai igual, pixel a pixel", () => {
  it.each([
    ["9:16 com 9 produtos", STORY, 9],
    ["9:16 com 4 produtos", STORY, 4],
    ["4:5 com 6 produtos", FEED, 6],
  ] as const)(
    "banner %s",
    async (_, spec, count) => {
      const result = compare(await catalogSvg(spec, piece(count)), spec);

      // O painel e cada card.
      expect(result.shadows).toBe(count + 1);
      expect(result.missing).toBe(0);
      expect(result.svg).not.toContain("feGaussianBlur");
      expect(result.differing).toBe(0);
    },
    60_000,
  );

  it.each([
    ["9:16", SPOTLIGHT_STORY],
    ["4:5", SPOTLIGHT_FEED],
  ] as const)(
    "banner de destaque %s",
    async (_, spec: SpotlightSpec) => {
      const svg = await svgOf(
        <SpotlightPiece
          spec={spec}
          kind="offer"
          title="Oferta da semana"
          card={{ ...cards(1)[0], comboOffer: "3 por R$ 20,00" }}
          photoSize={{ width: 640, height: 480 }}
          notes={["Válida até 15/12"]}
          store={{ address: "Rua Paranaguá, 663", whatsapp: "(44) 99136-5567", site: "uaus.com.br" }}
          date={new Date("2026-12-09T15:00:00Z")}
          art={{ header, footer }}
        />,
        spec,
      );
      const result = compare(svg, spec);

      expect(result.shadows).toBe(2);
      expect(result.differing).toBe(0);
    },
    60_000,
  );
});

describe("quais sombras entram", () => {
  it("a página do PDF não tem sombra esfumada, e o relevo do título fica com o resvg", async () => {
    const svg = await catalogSvg(PAGE, piece(6, { caption: "Página 1 de 5" }));

    expect(findShadows(svg, PAGE.width, PAGE.height)).toEqual([]);
    expect(svg).toContain("feDropShadow");
  });

  it("a chave não depende do que a peça mostra: a amostra do aquecimento serve à peça de verdade", async () => {
    const real = await catalogSvg(STORY, piece(9, { title: "Brinquedos", caption: undefined }));
    const sample = await catalogSvg(STORY, samplePiece("story", 9));
    const keys = (svg: string) => findShadows(svg, STORY.width, STORY.height).map((fragment) => fragment.key);

    expect(keys(sample)).toEqual(keys(real));
    expect(keys(real)).toHaveLength(10);
  });

  it("formato ou quantidade diferente é outra chave: o card muda de lugar e de tamanho", async () => {
    const keys = async (count: number) =>
      new Set(
        findShadows(await catalogSvg(STORY, piece(count)), STORY.width, STORY.height).map((f) => f.key),
      );
    const nine = await keys(9);
    const six = await keys(6);

    // O painel é o mesmo; os cards, não.
    expect([...six].filter((key) => nine.has(key))).toHaveLength(1);
  });

  it("sombra que não é a simples (outro filtro) fica com o resvg", async () => {
    const svg = await catalogSvg(STORY, piece(2));
    const changed = svg.replaceAll('operator="in"/>', 'operator="in"/><feOffset dx="1"/>');

    expect(findShadows(svg, STORY.width, STORY.height)).toHaveLength(3);
    expect(findShadows(changed, STORY.width, STORY.height)).toEqual([]);
  });

  it("troca só a sombra que já tem imagem; a que falta continua como filtro", async () => {
    const svg = await catalogSvg(STORY, piece(2));
    const fragments = findShadows(svg, STORY.width, STORY.height);
    const { svg: replaced, missing } = applyShadowImages(
      svg,
      fragments,
      new Map([[fragments[1].key, "data:x"]]),
    );

    expect(missing.map((fragment) => fragment.key)).toEqual([fragments[0].key, fragments[2].key]);
    expect(replaced.match(/<image x="\d+" y="\d+" width="\d+" height="\d+" href="data:x"\/>/g)).toHaveLength(
      1,
    );
    expect(replaced.match(/feGaussianBlur/g)).toHaveLength(2);
  });
});
