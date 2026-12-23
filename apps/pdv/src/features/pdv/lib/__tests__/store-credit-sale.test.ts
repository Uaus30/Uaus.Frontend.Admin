// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { computeSaleTotal } from "@/services/sales.service";
import { buildSalePayload } from "../build-sale-payload";
import { buildSaleReceipt } from "../build-sale-receipt";
import type { PdvItem } from "../../types";

/** A venda paga com vale-troca, na gravação e no papel (22/12/2026). */
const ITEM: PdvItem = {
  id: "linha-1",
  productId: 9,
  name: "Mochila",
  price: 30,
  quantity: 1,
  discount: 0,
  availableStock: 4,
};
const CASH = { id: 1, createdAt: "", updatedAt: null, name: "Dinheiro", isActive: true, installments: [] };

function build(overrides: Partial<Parameters<typeof buildSalePayload>[0]>) {
  return buildSalePayload({
    sessionId: 3,
    consumer: { customerId: null, name: "", document: "" },
    globalDiscount: 0,
    items: [ITEM],
    payments: [{ paymentMethodId: 1, amount: 0, installmentNumber: 1 }],
    paymentMethods: [CASH],
    paymentMethodNameById: { 1: "Dinheiro" },
    ...overrides,
  });
}

describe("venda com vale-troca", () => {
  it("o vale entra no desconto e o cliente paga a diferença", () => {
    const payload = build({
      globalDiscount: 2,
      storeCredits: [{ code: "TR2345", amount: 20 }],
      payments: [{ paymentMethodId: 1, amount: 8, installmentNumber: 1 }],
    });

    expect(payload.discount).toBe(22);
    expect(computeSaleTotal(payload.items, payload.discount)).toBe(8);
    expect(payload.storeCredit?.credits).toEqual([{ code: "TR2345", amount: 20 }]);
    expect(payload.payments).toHaveLength(1);
  });

  it("vale maior que a compra: vai o que abateu, sem forma de pagamento, e a sobra vira vale", () => {
    const payload = build({
      storeCredits: [
        { code: "TR2345", amount: 50 },
        { code: "TR9999", amount: 10 },
      ],
    });

    // O segundo vale não foi preciso: não pode ir na venda, senão seria gasto à toa.
    expect(payload.storeCredit).toEqual({
      credits: [{ code: "TR2345", amount: 30 }],
      refundPaymentMethodId: null,
      refundNotes: null,
    });
    expect(payload.payments).toEqual([]);
  });

  it("a sobra em dinheiro leva a forma e a justificativa", () => {
    const leftoverRefund = { paymentMethodId: 1, notes: " Não quis outro produto " };

    expect(
      build({ storeCredits: [{ code: "TR2345", amount: 50 }], leftoverRefund }).storeCredit,
    ).toMatchObject({ refundPaymentMethodId: 1, refundNotes: "Não quis outro produto" });
    // Sem sobra não há o que devolver, mesmo com a escolha feita antes.
    expect(
      build({ storeCredits: [{ code: "TR2345", amount: 30 }], leftoverRefund }).storeCredit,
    ).toMatchObject({ refundPaymentMethodId: null, refundNotes: null });
  });

  it("venda sem vale não ganha o bloco", () => {
    expect(
      build({ payments: [{ paymentMethodId: 1, amount: 30, installmentNumber: 1 }] }).storeCredit,
    ).toBeNull();
  });

  it("no papel o vale sai em linha própria, fora do desconto", () => {
    const receipt = buildSaleReceipt({
      saved: {
        receiptNumber: 10,
        createdAt: "2026-12-22T10:00:00",
        total: 0,
        notes: null,
        customerDocument: null,
        offline: false,
      },
      items: [ITEM],
      payments: [{ paymentMethodId: 1, amount: 0, installmentNumber: 1 }],
      paymentMethodNameById: { 1: "Dinheiro" },
      globalDiscount: 0,
      storeCredits: [{ code: "TR2345", amount: 50 }],
      operatorName: "Ana",
      consumerDocument: "",
      receivedAmount: 0,
      change: 0,
      isReedition: false,
      companySettings: { usesCashRegister: true },
    });

    expect(receipt).toMatchObject({
      discount: 0,
      storeCredits: [{ code: "TR2345", amount: 30 }],
      payments: [],
    });
  });
});
