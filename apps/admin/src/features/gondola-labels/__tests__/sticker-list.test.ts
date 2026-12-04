import { describe, expect, it } from "vitest";
import type { ProductPdvSearchDto } from "@workspace/api-client-react";
import {
  addSticker,
  clampCopies,
  firstUnpricedSticker,
  stickerCount,
  stickerNameOf,
  stickerPriceInputOf,
  stickerPriceOf,
  type StickerDraft,
} from "../sticker-list";

/** Preço sem edição de mentira: o de tabela, menos R$ 1 no produto 41 (como se fosse promoção). */
const semEdicao = (draft: StickerDraft) =>
  draft.productId === 41 ? draft.catalogPrice - 1 : draft.catalogPrice;

function produto(id: number, patch?: Partial<ProductPdvSearchDto>): ProductPdvSearchDto {
  return {
    id,
    name: `PRODUTO ${id}`,
    barcode: `78900000000${id}`,
    price: 12.5,
    ...patch,
  } as ProductPdvSearchDto;
}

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

describe("clampCopies", () => {
  it("vazio, zero, negativo ou bobagem vira 1; fração desce; acima do teto, o teto", () => {
    expect(clampCopies(0, 20)).toBe(1);
    expect(clampCopies(-3, 20)).toBe(1);
    expect(clampCopies(Number.NaN, 20)).toBe(1);
    expect(clampCopies(2.7, 20)).toBe(2);
    expect(clampCopies(50, 20)).toBe(20);
    expect(clampCopies(50, 99)).toBe(50);
  });
});

describe("addSticker", () => {
  it("o produto entra com o nome e o preço do cadastro, sem nada editado", () => {
    expect(addSticker([], produto(7, { productGroupId: 41 }), 20)).toEqual([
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

  it("o mesmo produto de novo soma uma cópia, sem repetir a linha, até o teto do tipo", () => {
    const uma = addSticker([], produto(7), 20);
    const duas = addSticker(uma, produto(7), 20);

    expect(duas).toHaveLength(1);
    expect(duas[0].copies).toBe(2);
    expect(addSticker([{ ...duas[0], copies: 20 }], produto(7), 20)[0].copies).toBe(20);
    expect(addSticker([{ ...duas[0], copies: 20 }], produto(7), 99)[0].copies).toBe(21);
    // Campo de cópias limpo (0) conta como 1 no papel: o próximo vira 2.
    expect(addSticker([{ ...duas[0], copies: 0 }], produto(7), 20)[0].copies).toBe(2);
  });

  it("produto sem grupo (API antiga) entra com o grupo nulo", () => {
    expect(addSticker([], produto(3, { productGroupId: undefined }), 20)[0].productGroupId).toBeNull();
  });
});

describe("o preço da peça", () => {
  it("sem edição, sai o preço sem edição do tipo, lido na hora", () => {
    const emPromocao = rascunho({ productId: 41 });

    expect(stickerPriceOf(emPromocao, semEdicao)).toBe(11.5);
    expect(stickerPriceInputOf(emPromocao, semEdicao)).toBe("11,50");
  });

  it("o preço digitado vence o sem edição", () => {
    const editado = rascunho({ productId: 41, priceInput: "7,49" });

    expect(stickerPriceOf(editado, semEdicao)).toBe(7.49);
    expect(stickerPriceInputOf(editado, semEdicao)).toBe("7,49");
  });

  it("campo apagado fica vazio na tela e vale zero — não volta sozinho ao sem edição", () => {
    const apagado = rascunho({ priceInput: "" });

    expect(stickerPriceInputOf(apagado, semEdicao)).toBe("");
    expect(stickerPriceOf(apagado, semEdicao)).toBe(0);
  });
});

describe("firstUnpricedSticker", () => {
  it("acha o primeiro sem preço válido: vazio, zero ou bobagem", () => {
    const lista = [
      rascunho({ productId: 1 }),
      rascunho({ productId: 2, priceInput: "0,00" }),
      rascunho({ productId: 3, priceInput: "abc" }),
    ];

    expect(firstUnpricedSticker(lista, semEdicao)?.productId).toBe(2);
    expect(firstUnpricedSticker([rascunho()], semEdicao)).toBeUndefined();
  });

  it("produto de cadastro com preço zero e sem edição também não vai ao papel", () => {
    expect(firstUnpricedSticker([rascunho({ catalogPrice: 0 })], semEdicao)?.productId).toBe(1);
  });
});

describe("stickerNameOf e stickerCount", () => {
  it("o nome digitado vai ao papel, e o do cadastro quando o campo fica em branco", () => {
    expect(stickerNameOf(rascunho({ name: "  Copo  " }))).toBe("Copo");
    expect(stickerNameOf(rascunho({ name: "   " }))).toBe("COPO AMERICANO");
  });

  it("a conta da tela é a da folha: cada linha no intervalo do tipo", () => {
    const lista = [
      rascunho({ copies: 3 }),
      rascunho({ productId: 2, copies: 0 }),
      rascunho({ productId: 3, copies: 150 }),
    ];

    expect(stickerCount(lista, 20)).toBe(3 + 1 + 20);
    expect(stickerCount(lista, 99)).toBe(3 + 1 + 99);
    expect(stickerCount([], 20)).toBe(0);
  });
});
