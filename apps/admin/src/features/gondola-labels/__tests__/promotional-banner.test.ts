import { describe, expect, it } from "vitest";
import type { PromotionRule, ShelfPrice } from "@workspace/core";
import { BANNER_MAX_COPIES } from "@/lib/promotion-banner";
import { PROMOTIONAL_BANNER, bannerDefaultPrice, promotionalBannerItemsOf } from "../promotional-banner";
import type { StickerDraft } from "../sticker-list";

/** Relâmpago de R$ 9,90 no grupo 41; combo no grupo 42; o resto sem promoção. */
const precoDeAgora = (productGroupId: number | null | undefined, price: number): ShelfPrice => {
  const promotion = {} as PromotionRule;
  if (productGroupId === 41) return { kind: "unit", price: 9.9, referencePrice: price, promotion };
  if (productGroupId === 42) return { kind: "combo", price, offer: "3 por R$ 20,00", promotion };
  return { kind: "regular", price };
};

function rascunho(patch?: Partial<StickerDraft>): StickerDraft {
  return {
    productId: 1,
    productGroupId: null,
    catalogName: "COPO AMERICANO",
    catalogPrice: 12.5,
    name: "",
    priceInput: null,
    copies: 1,
    ...patch,
  };
}

describe("bannerDefaultPrice", () => {
  const semEdicao = bannerDefaultPrice(precoDeAgora);

  it("sem edição, o banner segue o preço de agora: o promocional na relâmpago", () => {
    expect(semEdicao(rascunho({ productGroupId: 41 }))).toBe(9.9);
  });

  it("sem promoção e no combo, o de tabela — o '3 por' é preço de kit", () => {
    expect(semEdicao(rascunho())).toBe(12.5);
    expect(semEdicao(rascunho({ productGroupId: 42 }))).toBe(12.5);
  });
});

describe("promotionalBannerItemsOf", () => {
  it("monta os banners na ordem da lista, sem frase acima do preço e com as cópias no intervalo", () => {
    const lista = [
      rascunho({ productId: 1, productGroupId: 41, name: "Copo", copies: 3 }),
      rascunho({ productId: 2, catalogName: "ESMALTE", priceInput: "4,5", copies: 0 }),
      rascunho({ productId: 3, catalogName: "BALDE", copies: 99 }),
    ];

    expect(promotionalBannerItemsOf(lista, bannerDefaultPrice(precoDeAgora))).toEqual([
      { productName: "Copo", lead: "", price: 9.9, copies: 3 },
      { productName: "ESMALTE", lead: "", price: 4.5, copies: 1 },
      { productName: "BALDE", lead: "", price: 12.5, copies: BANNER_MAX_COPIES },
    ]);
  });
});

describe("PROMOTIONAL_BANNER", () => {
  it("a folha é a de Promoções, com 'PROMOÇÃO' quando o título fica em branco", () => {
    const html = PROMOTIONAL_BANNER.buildSheetHtml([rascunho()], bannerDefaultPrice(precoDeAgora), "  ");

    expect(html).toContain("<title>Banners de promoção</title>");
    expect(html).toContain(">PROMOÇÃO</div>");
    expect(PROMOTIONAL_BANNER.maxCopies).toBe(BANNER_MAX_COPIES);
  });
});
