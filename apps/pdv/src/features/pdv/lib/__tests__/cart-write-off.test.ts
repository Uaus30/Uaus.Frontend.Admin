import { describe, expect, it } from "vitest";
import { COUPON_DISCOUNT_TYPE } from "@workspace/api-client-react";
import { EMPTY_CONSUMER, type AppliedCoupon, type PdvItem } from "@/stores/pdv-cart";
import { cartToWriteOffDraft, describeLeftOut } from "../cart-write-off";

const line = (overrides: Partial<PdvItem> = {}): PdvItem => ({
  id: "linha-1",
  productId: 7,
  name: "Copo de vidro",
  barcode: "7890000000007",
  price: 9,
  quantity: 1,
  discount: 0,
  availableStock: 3,
  ...overrides,
});

const CUPOM: AppliedCoupon = {
  couponId: 7,
  code: "NATAL2026",
  description: "Natal",
  discountType: COUPON_DISCOUNT_TYPE.Amount,
  discountValue: 5,
  answers: [],
};

describe("cartToWriteOffDraft", () => {
  it("soma o mesmo produto de duas linhas: o backend recusa produto repetido", () => {
    const draft = cartToWriteOffDraft([
      line({ id: "a", quantity: 2, availableStock: 3 }),
      line({ id: "b", productId: 8, name: "Prato", quantity: 1, availableStock: 9 }),
      line({ id: "c", quantity: 2, availableStock: 4 }),
    ]);

    expect(draft).toEqual([
      { productId: 7, name: "Copo de vidro", barcode: "7890000000007", quantity: 4, availableStock: 4 },
      { productId: 8, name: "Prato", barcode: "7890000000007", quantity: 1, availableStock: 9 },
    ]);
  });

  it("duas linhas que cabem sozinhas podem não caber juntas", () => {
    const [copo] = cartToWriteOffDraft([
      line({ id: "a", quantity: 2, availableStock: 3 }),
      line({ id: "b", quantity: 2, availableStock: 3 }),
    ]);

    expect(copo.quantity).toBeGreaterThan(copo.availableStock);
  });

  it("produto sem código de barras entra com o código vazio", () => {
    expect(cartToWriteOffDraft([line({ barcode: undefined })])[0].barcode).toBe("");
  });

  it("carrinho vazio vira lista vazia", () => {
    expect(cartToWriteOffDraft([])).toEqual([]);
  });
});

describe("describeLeftOut", () => {
  const base = { consumer: EMPTY_CONSUMER, coupon: null, globalDiscount: 0, items: [line()] };

  it("carrinho só com produtos: nada a avisar", () => {
    expect(describeLeftOut(base)).toBeNull();
  });

  it("um só item no singular", () => {
    expect(describeLeftOut({ ...base, consumer: { ...EMPTY_CONSUMER, customerId: 3, name: "Ana" } })).toBe(
      "Fica de fora da baixa: o cliente.",
    );
  });

  it("junta cliente, cupom, desconto e acréscimo como se fala", () => {
    expect(
      describeLeftOut({
        consumer: { ...EMPTY_CONSUMER, document: "12345678909" },
        coupon: CUPOM,
        globalDiscount: 0,
        items: [line({ discount: 1 }), line({ id: "b", surcharge: 5 })],
      }),
    ).toBe("Ficam de fora da baixa: o cliente, o cupom, o desconto e o acréscimo.");
  });

  it("o prêmio do cartão não é cupom perdido: continua com o cliente", () => {
    expect(
      describeLeftOut({
        ...base,
        consumer: { ...EMPTY_CONSUMER, customerId: 3, name: "Ana" },
        coupon: { ...CUPOM, loyaltyRewardId: 12 },
      }),
    ).toBe(
      "Fica de fora da baixa: o cliente. O prêmio do cartão continua com o cliente para a próxima compra.",
    );
  });

  it("desconto da venda inteira também conta", () => {
    expect(describeLeftOut({ ...base, globalDiscount: 2 })).toBe("Fica de fora da baixa: o desconto.");
  });
});
