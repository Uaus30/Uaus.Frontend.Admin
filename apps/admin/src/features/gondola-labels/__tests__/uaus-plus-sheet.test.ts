import { describe, expect, it } from "vitest";
import {
  UAUS_PLUS_LABELS_PER_PAGE,
  UAUS_PLUS_NAME_MAX_CHARS,
  buildUausPlusSheetHtml,
  uausPlusNameFontSizePt,
  uausPlusPriceFontSizePt,
  uausPlusPriceParts,
  uausPlusTitleFontSizePt,
  uausPlusTitleHtml,
} from "../uaus-plus-sheet";

const etiquetas = (html: string) => html.split('class="tag"').length - 1;
const folhas = (html: string) => html.split('class="page"').length - 1;
/** Uma etiqueta da folha: o nome não importa para o teste da grade e do preço. */
const item = (price: number, copies: number, name = "COPO AMERICANO") => ({ name, price, copies });

describe("a medida da folha", () => {
  it("36 por folha: 4 colunas × 9 linhas de 4 × 3 cm", () => {
    expect(UAUS_PLUS_LABELS_PER_PAGE).toBe(36);
  });
});

describe("uausPlusTitleFontSizePt", () => {
  it("'Uaus+' sai no teto de 24pt; título longo encolhe para caber numa linha, até 8pt", () => {
    expect(uausPlusTitleFontSizePt("Uaus+")).toBe(24);
    expect(uausPlusTitleFontSizePt("PROMOÇÃO")).toBe(16);
    expect(uausPlusTitleFontSizePt("Uaus+ Casa e Decoração")).toBe(8);
  });
});

describe("o preço", () => {
  it("o corpo cai com os dígitos: 38 até dois, 30, 22 e 18pt — o nome em cima tira altura", () => {
    expect(uausPlusPriceFontSizePt("9")).toBe(38);
    expect(uausPlusPriceFontSizePt("39")).toBe(38);
    expect(uausPlusPriceFontSizePt("129")).toBe(30);
    expect(uausPlusPriceFontSizePt("1.299")).toBe(22);
    expect(uausPlusPriceFontSizePt("12.990")).toBe(18);
  });

  it("os centavos saem a 55% do corpo, com uma casa", () => {
    expect(uausPlusPriceParts(39.9)).toEqual({ integer: "39", cents: "90", sizePt: 38, centsSizePt: 20.9 });
    expect(uausPlusPriceParts(129.9).centsSizePt).toBe(16.5);
  });
});

describe("uausPlusNameFontSizePt", () => {
  it("o nome curto sai no teto de 7,5pt; o longo encolhe de meio em meio ponto, até 6,5pt", () => {
    expect(UAUS_PLUS_NAME_MAX_CHARS).toBe(24);
    expect(uausPlusNameFontSizePt("COPO AMERICANO")).toBe(7.5);
    expect(uausPlusNameFontSizePt("LUMINÁRIA DE MESA LED 1")).toBe(6.5);
    expect(uausPlusNameFontSizePt("ABAJUR DE MESA COM CUPULA")).toBe(6.5);
    expect(uausPlusNameFontSizePt("ABAJUR DE MESA COM CUP")).toBe(7);
  });
});

describe("uausPlusTitleHtml", () => {
  it("todo '+' sai em verde, e o resto do título é escapado", () => {
    expect(uausPlusTitleHtml("Uaus+")).toBe('Uaus<span class="plus">+</span>');
    expect(uausPlusTitleHtml("A&B <+>")).toBe('A&amp;B &lt;<span class="plus">+</span>&gt;');
    expect(uausPlusTitleHtml("OFERTA")).toBe("OFERTA");
  });
});

describe("buildUausPlusSheetHtml", () => {
  it("cada cópia vira uma etiqueta, com o título e o preço do esboço: '39,' grande e '90' menor", () => {
    const html = buildUausPlusSheetHtml([item(39.9, 3)], "Uaus+");

    expect(etiquetas(html)).toBe(3);
    expect(html).toContain(
      '<div class="tag-head" style="font-size:24pt;"><span class="tag-title">Uaus<span class="plus">+</span></span></div>',
    );
    expect(html).toContain(
      '<div class="tag-price" style="font-size:38pt;"><span>39,</span><span style="font-size:20.9pt;">90</span></div>',
    );
    expect(html).not.toContain("R$");
  });

  it("o nome sai numa linha acima do preço, escapado; sem nome, só o preço", () => {
    const html = buildUausPlusSheetHtml([item(39.9, 1, "COPO <B> & CIA")], "Uaus+");

    expect(html).toContain(
      '<div class="tag-body"><div class="tag-name" style="font-size:7.5pt;">COPO &lt;B&gt; &amp; CIA</div><div class="tag-price"',
    );
    expect(buildUausPlusSheetHtml([item(39.9, 1, "  ")], "Uaus+")).not.toContain('<div class="tag-name"');
  });

  it("o título vai inteiro num span: solto na faixa flex, o espaço depois do '+' sumia", () => {
    const html = buildUausPlusSheetHtml([item(39.9, 1)], "Uaus+ Casa");

    // A faixa tem um filho só; o texto " Casa" fica DENTRO dele, com o espaço.
    expect(html).toContain(
      '<div class="tag-head" style="font-size:13pt;"><span class="tag-title">Uaus<span class="plus">+</span> Casa</span></div>',
    );
  });

  it("a grade tem tantas colunas quantas as etiquetas, até 4 — sem traço sobre célula vazia", () => {
    expect(buildUausPlusSheetHtml([item(39.9, 1)], "Uaus+")).toContain(
      "grid-template-columns:repeat(1,40mm)",
    );
    expect(buildUausPlusSheetHtml([item(39.9, 3)], "Uaus+")).toContain(
      "grid-template-columns:repeat(3,40mm)",
    );
    expect(buildUausPlusSheetHtml([item(39.9, 9)], "Uaus+")).toContain(
      "grid-template-columns:repeat(4,40mm)",
    );
  });

  it("37 etiquetas ocupam duas folhas: 36 e uma, cada folha com a sua grade", () => {
    const html = buildUausPlusSheetHtml([item(39.9, 30), item(129.9, 7)], "Uaus+");

    expect(etiquetas(html)).toBe(37);
    expect(folhas(html)).toBe(2);
    expect(html).toContain("grid-template-columns:repeat(1,40mm)");
  });

  it("a aba se imprime sozinha e tem o botão 'Imprimir de novo'", () => {
    const html = buildUausPlusSheetHtml([item(9.9, 1)], "Uaus+");

    expect(html).toContain('id="reprint"');
    expect(html).toContain("window.print()");
    expect(html).toContain("@page { size: A4 portrait; margin: 8mm; }");
  });
});
