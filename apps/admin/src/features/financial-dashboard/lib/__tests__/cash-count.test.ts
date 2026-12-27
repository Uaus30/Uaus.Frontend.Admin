import { describe, expect, it } from "vitest";
import type { CashCountExpectedDto } from "@workspace/api-client-react";
import { amountOf, cashCountPreview, shortStamp, type CashCountForm } from "../cash-count";

/** O previsto do teste do backend: 2.720 antes dos fixos; aluguel 500 e luz 100. */
const expected: CashCountExpectedDto = {
  canCount: true,
  month: "2026-11",
  openingBalance: 2000,
  revenue: 1000,
  contributions: 200,
  purchasesPaid: 400,
  variableCosts: 80,
  previousAdjustments: 0,
  expectedBeforeFixedCosts: 2720,
  fixedCosts: [
    { fixedCostId: 1, name: "Aluguel", amount: 500, paidInLastCount: false },
    { fixedCostId: 2, name: "Luz", amount: 100, paidInLastCount: false },
  ],
};

function form(partial: Partial<CashCountForm>): CashCountForm {
  return { drawer: "", bank: "", cardReceivable: "", paidFixedCostIds: [], notes: "", ...partial };
}

describe("cashCountPreview — a conta da conferência na tela (29/11/2026)", () => {
  it("soma o contado e tira do previsto só os fixos marcados como pagos", () => {
    const preview = cashCountPreview(
      expected,
      form({ drawer: "300", bank: "1800", cardReceivable: "100", paidFixedCostIds: [1] }),
    );

    expect(preview.counted).toBe(2200);
    expect(preview.fixedCostsPaid).toBe(500);
    expect(preview.expected).toBe(2220);
    expect(preview.difference).toBe(-20);
    expect(preview.outcome).toBe("shortfall");
    expect(preview.needsReason).toBe(true);
  });

  it("bateu só no centavo; qualquer falta pede motivo, a sobra não (pedido do dono)", () => {
    expect(cashCountPreview(expected, form({ drawer: "2720" }))).toMatchObject({
      outcome: "match",
      needsReason: false,
    });
    expect(cashCountPreview(expected, form({ drawer: "2719.99" }))).toMatchObject({
      outcome: "shortfall",
      needsReason: true,
    });
    expect(cashCountPreview(expected, form({ drawer: "2720.01" }))).toMatchObject({
      outcome: "surplus",
      needsReason: false,
    });
  });

  it("antes de digitar, nada de falta: o resultado espera (smoke de 29/11/2026)", () => {
    expect(cashCountPreview(expected, form({}))).toMatchObject({ outcome: "pending", needsReason: false });
    expect(cashCountPreview(expected, form({ bank: "0" }))).toMatchObject({
      outcome: "shortfall",
      needsReason: true,
    });
  });

  it("sobra não pede motivo", () => {
    const preview = cashCountPreview(expected, form({ drawer: "2800" }));
    expect(preview).toMatchObject({ difference: 80, outcome: "surplus", needsReason: false });
  });

  it("arredonda em centavos: 0,1 + 0,2 não vira diferença", () => {
    const zerado = { ...expected, expectedBeforeFixedCosts: 0.3, fixedCosts: [] };
    expect(cashCountPreview(zerado, form({ drawer: "0.1", bank: "0.2" })).difference).toBe(0);
  });
});

describe("amountOf e shortStamp", () => {
  it("lê o milhar: 1.800 na gaveta não é R$ 1,80 (varredura, 26/12/2026)", () => {
    expect(amountOf("1.800")).toBe(1800);
    expect(amountOf("1.800,50")).toBe(1800.5);
    expect(amountOf("2719.99")).toBe(2719.99);
  });

  it("vazio e bobagem são zero; vírgula vale como ponto", () => {
    expect(amountOf("")).toBe(0);
    expect(amountOf("abc")).toBe(0);
    expect(amountOf("12,5")).toBe(12.5);
  });

  it("mostra a hora da API como veio, sem passar pelo fuso do aparelho", () => {
    expect(shortStamp("2026-11-20T15:04:10")).toBe("20/11 15:04");
  });
});
