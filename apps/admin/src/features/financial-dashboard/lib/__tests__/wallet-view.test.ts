import { describe, expect, it } from "vitest";
import type { PurchaseBudgetDto } from "../../types";
import { costsCoverage, salesSplit } from "../wallet-view";

/** Novembro de 2026 até o dia 26, em produção (o exemplo do plano, seção 3.3). */
function novembro(overrides: Partial<PurchaseBudgetDto> = {}): PurchaseBudgetDto {
  return {
    revenue: 6301.13,
    costOfSales: 3789.26,
    grossProfit: 2511.87,
    overPurchase: 0,
    costs: 892.89,
    costsCovered: 892.89,
    reinvestments: 0,
    ...overrides,
  } as PurchaseBudgetDto;
}

describe("salesSplit — para onde foi o que se vendeu", () => {
  it("novembro: 60% volta ao Capital de Giro, 14% paga os custos, 26% é lucro", () => {
    const fatias = salesSplit(novembro());

    expect(fatias.map((f) => [f.key, f.value])).toEqual([
      ["costOfSales", 3789.26],
      ["costs", 892.89],
      ["profit", 1618.98],
    ]);
    expect(fatias.map((f) => Math.round(f.share * 100))).toEqual([60, 14, 26]);
  });

  it("a compra acima da cota sai do lucro antes dos custos, como na conta do backend", () => {
    const fatias = salesSplit(novembro({ overPurchase: 962.42 }));

    expect(fatias.find((f) => f.key === "overPurchase")?.value).toBe(962.42);
    expect(fatias.find((f) => f.key === "profit")?.value).toBe(656.56);
  });

  it("lucro bruto que não cobre os custos não inventa fatia de lucro", () => {
    const fatias = salesSplit(novembro({ revenue: 750, costOfSales: 450, grossProfit: 300, costs: 864.9 }));

    expect(fatias.map((f) => [f.key, f.value])).toEqual([
      ["costOfSales", 450],
      ["costs", 300],
    ]);
  });

  it("o reinvestimento sai antes dos custos, como no backend: a rosca não diz que pagou o que o cartão diz que falta", () => {
    // Lucro bruto 1.000, reinvestido 500, custos 800: o backend cobre só 500.
    const fatias = salesSplit(
      novembro({ revenue: 2500, costOfSales: 1500, grossProfit: 1000, reinvestments: 500, costs: 800 }),
    );

    expect(fatias.find((f) => f.key === "reinvested")?.value).toBe(500);
    expect(fatias.find((f) => f.key === "costs")?.value).toBe(500);
    expect(fatias.find((f) => f.key === "profit")).toBeUndefined();
  });

  it("mês sem venda não tem rosca", () => {
    expect(salesSplit(novembro({ revenue: 0 }))).toEqual([]);
  });
});

describe("costsCoverage", () => {
  it("é a fração coberta, entre 0 e 1", () => {
    expect(costsCoverage(novembro({ costs: 864.9, costsCovered: 432.45 }))).toBeCloseTo(0.5);
    expect(costsCoverage(novembro({ costs: 0, costsCovered: 0 }))).toBe(1);
  });
});
