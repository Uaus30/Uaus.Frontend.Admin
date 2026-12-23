import { describe, expect, it } from "vitest";
import { describeStoreCreditOutcome } from "./store-credit-view";

const clean = (text: string) => text.replace(/\s/g, " ");

describe("describeStoreCreditOutcome", () => {
  it("vale em aberto não tem o que contar", () => {
    expect(describeStoreCreditOutcome({ statusName: "Em aberto", refundedAmount: 0 })).toBe("");
  });

  it("usado numa compra menor diz onde está a sobra", () => {
    const text = describeStoreCreditOutcome({
      statusName: "Usado",
      closedAt: "2026-12-22T15:00:00",
      redeemedSaleId: 12,
      leftoverCode: "TR9999",
      leftoverAmount: 10,
    });
    expect(clean(text)).toBe("Usado na venda #12 em 22/12/2026 · sobra de R$ 10,00 no vale TR9999");
  });

  it("devolvido em dinheiro diz a forma e a justificativa", () => {
    const text = describeStoreCreditOutcome({
      statusName: "Devolvido",
      closedAt: "2026-12-22T15:00:00",
      refundedAmount: 50,
      refundPaymentMethodName: "Dinheiro",
      refundNotes: "Não quis outro produto",
    });
    expect(clean(text)).toBe('R$ 50,00 devolvidos (Dinheiro) em 22/12/2026 · "Não quis outro produto"');
  });
});
