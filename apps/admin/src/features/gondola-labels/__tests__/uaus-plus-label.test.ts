import { describe, expect, it } from "vitest";
import type { PromotionRule, ShelfPrice } from "@workspace/core";
import type { StickerDraft } from "../sticker-list";
import { stickerPriceInputOf } from "../sticker-list";
import {
  DEFAULT_UAUS_PLUS_TITLE,
  UAUS_PLUS_LABEL,
  UAUS_PLUS_MAX_COPIES,
  uausPlusDefaultPrice,
  uausPlusItemsOf,
  uausPlusNameOf,
  uausPlusTitleOf,
} from "../uaus-plus-label";

/** Relâmpago de R$ 29,90 no grupo 41; o resto sem promoção. */
const precoDeAgora = (productGroupId: number | null | undefined, price: number): ShelfPrice =>
  productGroupId === 41
    ? { kind: "unit", price: 29.9, referencePrice: price, promotion: {} as PromotionRule }
    : { kind: "regular", price };

function rascunho(patch?: Partial<StickerDraft>): StickerDraft {
  return {
    productId: 1,
    productGroupId: null,
    catalogName: "LUMINÁRIA DE MESA",
    catalogPrice: 39.9,
    name: "",
    priceInput: null,
    copies: 1,
    ...patch,
  };
}

describe("uausPlusTitleOf", () => {
  it("o digitado sai como está (sem caixa alta), e o campo vazio sai 'Uaus+'", () => {
    expect(uausPlusTitleOf("  Uaus+ Casa ")).toBe("Uaus+ Casa");
    expect(uausPlusTitleOf("   ")).toBe(DEFAULT_UAUS_PLUS_TITLE);
    expect(DEFAULT_UAUS_PLUS_TITLE).toBe("Uaus+");
  });
});

describe("uausPlusNameOf", () => {
  it("o nome digitado vai ao papel; em branco, o do cadastro", () => {
    expect(uausPlusNameOf(rascunho({ name: "  Luminária  " }))).toBe("Luminária");
    expect(uausPlusNameOf(rascunho({ name: "   " }))).toBe("LUMINÁRIA DE MESA");
  });

  it("até 24 caracteres sai inteiro; passou, corta com '…' sem deixar espaço antes dele", () => {
    expect(uausPlusNameOf(rascunho({ catalogName: "ABAJUR DE MESA COM CUPUL" }))).toBe(
      "ABAJUR DE MESA COM CUPUL",
    );
    expect(uausPlusNameOf(rascunho({ catalogName: "COPO TÉRMICO 473ML COM TAMPA" }))).toBe(
      "COPO TÉRMICO 473ML COM…",
    );
    // O 23º caractere é um espaço: o corte não deixa "CUPULAS …".
    expect(uausPlusNameOf(rascunho({ catalogName: "ABAJUR DE MESA CUPULAS PRETO" }))).toBe(
      "ABAJUR DE MESA CUPULAS…",
    );
  });
});

describe("o preço da etiqueta Uaus+", () => {
  it("sem edição, sai o de TABELA, mesmo com a relâmpago no ar — a etiqueta fica no produto", () => {
    const semEdicao = UAUS_PLUS_LABEL.defaultPrice(precoDeAgora);
    const emPromocao = rascunho({ productGroupId: 41 });

    expect(semEdicao).toBe(uausPlusDefaultPrice);
    expect(semEdicao(emPromocao)).toBe(39.9);
    expect(stickerPriceInputOf(emPromocao, semEdicao)).toBe("39,90");
  });

  it("monta as etiquetas na ordem da lista, com o digitado e as cópias até 99", () => {
    const lista = [
      rascunho({ copies: 3 }),
      rascunho({ productId: 2, name: "Abajur", priceInput: "29,90", copies: 0 }),
      rascunho({
        productId: 3,
        catalogName: "COPO TÉRMICO 473ML COM TAMPA",
        catalogPrice: 129.9,
        copies: 300,
      }),
    ];

    expect(uausPlusItemsOf(lista, uausPlusDefaultPrice)).toEqual([
      { name: "LUMINÁRIA DE MESA", price: 39.9, copies: 3 },
      { name: "Abajur", price: 29.9, copies: 1 },
      { name: "COPO TÉRMICO 473ML COM…", price: 129.9, copies: UAUS_PLUS_MAX_COPIES },
    ]);
    expect(UAUS_PLUS_LABEL.maxCopies).toBe(99);
  });
});

describe("UAUS_PLUS_LABEL", () => {
  it("a folha é a da Uaus+, com 'Uaus+' quando o título fica em branco", () => {
    const html = UAUS_PLUS_LABEL.buildSheetHtml([rascunho()], uausPlusDefaultPrice, "");

    expect(html).toContain("<title>Etiquetas Uaus+</title>");
    expect(html).toContain('<span class="tag-title">Uaus<span class="plus">+</span></span></div>');
  });
});
