import { describe, expect, it } from "vitest";
import type { ProductPdvSearchDto } from "@workspace/api-client-react";
import type { PromotionRule, ShelfPrice } from "@workspace/core";
import { BANNER_MAX_COPIES } from "@/lib/promotion-banner";
import {
  addBannerProduct,
  bannerNameOfDraft,
  bannerPriceInputOf,
  bannerPriceOfDraft,
  firstUnpricedBanner,
  promotionalBannerCount,
  promotionalBannerItemsOf,
  type PromotionalBannerDraft,
} from "../promotional-banner";

/** Relâmpago de R$ 9,90 no grupo 41; combo no grupo 42; o resto sem promoção. */
const precoDeAgora = (productGroupId: number | null | undefined, price: number): ShelfPrice => {
  const promotion = {} as PromotionRule;
  if (productGroupId === 41) return { kind: "unit", price: 9.9, referencePrice: price, promotion };
  if (productGroupId === 42) return { kind: "combo", price, offer: "3 por R$ 20,00", promotion };
  return { kind: "regular", price };
};

function produto(id: number, patch?: Partial<ProductPdvSearchDto>): ProductPdvSearchDto {
  return {
    id,
    name: `PRODUTO ${id}`,
    barcode: `78900000000${id}`,
    price: 12.5,
    ...patch,
  } as ProductPdvSearchDto;
}

function rascunho(patch?: Partial<PromotionalBannerDraft>): PromotionalBannerDraft {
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

describe("addBannerProduct", () => {
  it("o produto entra com o nome e o preço do cadastro, sem nada editado", () => {
    expect(addBannerProduct([], produto(7, { productGroupId: 41 }))).toEqual([
      {
        productId: 7,
        productGroupId: 41,
        catalogName: "PRODUTO 7",
        catalogPrice: 12.5,
        name: "",
        priceInput: null,
        copies: 1,
      },
    ]);
  });

  it("o mesmo produto de novo soma uma cópia, sem repetir a linha, até o teto", () => {
    const uma = addBannerProduct([], produto(7));
    const duas = addBannerProduct(uma, produto(7));

    expect(duas).toHaveLength(1);
    expect(duas[0].copies).toBe(2);
    expect(addBannerProduct([{ ...duas[0], copies: BANNER_MAX_COPIES }], produto(7))[0].copies).toBe(
      BANNER_MAX_COPIES,
    );
    // Campo de cópias limpo (0) conta como 1 no papel: o próximo vira 2.
    expect(addBannerProduct([{ ...duas[0], copies: 0 }], produto(7))[0].copies).toBe(2);
  });

  it("produto sem grupo (API antiga) entra com o grupo nulo", () => {
    expect(addBannerProduct([], produto(3, { productGroupId: undefined }))[0].productGroupId).toBeNull();
  });
});

describe("o preço do banner", () => {
  it("sem edição, segue o preço de agora: o promocional na relâmpago", () => {
    const emPromocao = rascunho({ productGroupId: 41 });

    expect(bannerPriceOfDraft(emPromocao, precoDeAgora)).toBe(9.9);
    expect(bannerPriceInputOf(emPromocao, precoDeAgora)).toBe("9,90");
  });

  it("sem promoção e no combo, o de tabela — o '3 por' é preço de kit", () => {
    expect(bannerPriceOfDraft(rascunho(), precoDeAgora)).toBe(12.5);
    expect(bannerPriceOfDraft(rascunho({ productGroupId: 42 }), precoDeAgora)).toBe(12.5);
  });

  it("o preço digitado vence o de agora, mesmo com promoção", () => {
    const editado = rascunho({ productGroupId: 41, priceInput: "7,49" });

    expect(bannerPriceOfDraft(editado, precoDeAgora)).toBe(7.49);
    expect(bannerPriceInputOf(editado, precoDeAgora)).toBe("7,49");
  });

  it("campo apagado fica vazio na tela e vale zero — não volta sozinho ao de agora", () => {
    const apagado = rascunho({ priceInput: "" });

    expect(bannerPriceInputOf(apagado, precoDeAgora)).toBe("");
    expect(bannerPriceOfDraft(apagado, precoDeAgora)).toBe(0);
  });
});

describe("firstUnpricedBanner", () => {
  it("acha o primeiro sem preço válido: vazio, zero ou bobagem", () => {
    const lista = [
      rascunho({ productId: 1 }),
      rascunho({ productId: 2, priceInput: "0,00" }),
      rascunho({ productId: 3, priceInput: "abc" }),
    ];

    expect(firstUnpricedBanner(lista, precoDeAgora)?.productId).toBe(2);
    expect(firstUnpricedBanner([rascunho()], precoDeAgora)).toBeUndefined();
  });

  it("produto de cadastro com preço zero e sem edição também não vai ao papel", () => {
    expect(firstUnpricedBanner([rascunho({ catalogPrice: 0 })], precoDeAgora)?.productId).toBe(1);
  });
});

describe("promotionalBannerItemsOf e promotionalBannerCount", () => {
  it("o nome digitado vai ao papel, e o do cadastro quando o campo fica em branco", () => {
    expect(bannerNameOfDraft(rascunho({ name: "  Copo  " }))).toBe("Copo");
    expect(bannerNameOfDraft(rascunho({ name: "   " }))).toBe("COPO AMERICANO");
  });

  it("monta os banners na ordem da lista, sem frase acima do preço e com as cópias no intervalo", () => {
    const lista = [
      rascunho({ productId: 1, productGroupId: 41, name: "Copo", copies: 3 }),
      rascunho({ productId: 2, catalogName: "ESMALTE", priceInput: "4,5", copies: 0 }),
      rascunho({ productId: 3, catalogName: "BALDE", copies: 99 }),
    ];

    expect(promotionalBannerItemsOf(lista, precoDeAgora)).toEqual([
      { productName: "Copo", lead: "", price: 9.9, copies: 3 },
      { productName: "ESMALTE", lead: "", price: 4.5, copies: 1 },
      { productName: "BALDE", lead: "", price: 12.5, copies: BANNER_MAX_COPIES },
    ]);
    // A conta da tela é a mesma da folha: 3 + 1 + 20.
    expect(promotionalBannerCount(lista)).toBe(24);
    expect(promotionalBannerCount([])).toBe(0);
  });
});
