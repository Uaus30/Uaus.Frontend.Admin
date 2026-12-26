import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinancialReportSummaryDto } from "@workspace/api-client-react";
import { FinancialReportKpis } from "../FinancialReportKpis";

/** Outubro/2026 (seção 1 do plano), arredondado. */
const summary: FinancialReportSummaryDto = {
  startDate: "2026-10-01",
  endDate: "2026-10-31",
  sales: {
    revenue: 12204,
    cost: 7309,
    profit: 4895,
    discount: 214,
    marginPercentage: 40.1,
    salesCount: 412,
    cancelledSalesCount: 0,
    itemsCount: 900,
    averageTicket: 29.62,
    startDate: "2026-10-01",
    endDate: "2026-10-31",
  },
  purchasesTotal: 7683,
  writeOffs: { totalCost: 175, totalQuantity: 9, byReason: [] },
  fixedCosts: { total: 865, items: [] },
  grossProfit: 4895,
  grossSales: 12654,
  discountsTotal: 450,
  itemDiscountsTotal: 236,
  promotionDiscountsTotal: 181,
  couponDiscountsTotal: 0,
  inventoryAdjustments: { shortageCost: 38, shortageQuantity: 4, surplusCost: 60, net: 22 },
  stockClearance: {
    cost: 412.5,
    recoveredCost: 371.9,
    revenue: 398,
    profit: -14.5,
    quantity: 31,
    marginThresholdPercent: 10,
  },
  purchasesPaidTotal: 7612,
  contributionsTotal: 0,
  netProfit: 3780,
  expenses: {
    total: 20,
    items: [{ expenseId: 1, expenseDate: "2026-10-12", description: "Laços", amount: 20 }],
  },
  cardFeesTotal: 55,
  partnerDistribution: [],
  warnings: [],
};

const page = () => (document.body.textContent ?? "").replace(/\u00a0/g, " ");

describe("FinancialReportKpis — a conta do fechamento no resumo", () => {
  afterEach(() => cleanup());

  it("separa as entradas de estoque das compras pagas", () => {
    render(<FinancialReportKpis summary={summary} isLoading={false} />);

    // O "Compras" antigo somava entradas: o nome agora diz o que é.
    expect(screen.getByText("Entradas de estoque")).toBeTruthy();
    expect(screen.getByText("Compras pagas")).toBeTruthy();
    expect(screen.queryByText("Compras no período")).toBeNull();
    expect(page()).toContain("R$ 7.683,00");
    expect(page()).toContain("R$ 7.612,00");
  });

  it("mostra os descontos por origem, com promoção e cupom como parcelas", () => {
    render(<FinancialReportKpis summary={summary} isLoading={false} />);

    expect(page()).toContain("No item R$ 236,00 (promoção R$ 181,00) · na venda R$ 214,00 (cupom R$ 0,00)");
  });

  it("põe as baixas dentro do lucro líquido e os acertos de inventário fora (versão 3)", () => {
    render(<FinancialReportKpis summary={summary} isLoading={false} />);

    expect(screen.getByText("Baixas a custo")).toBeTruthy();
    expect(screen.getByText("Lucro bruto − baixas − custos fixos e lançados − taxas")).toBeTruthy();
    // A sobra que somava no lucro (versão 2) não existe mais.
    expect(screen.queryByText("Sobras de estoque")).toBeNull();
    expect(screen.getByText("Acertos de inventário")).toBeTruthy();
    expect(page()).toContain("R$ 22,00");
    expect(page()).toContain("Faltas R$ 38,00 · sobras R$ 60,00 — fora do lucro");
  });

  it("mostra os custos lançados e as taxas, que descontam do lucro (versão 4)", () => {
    render(<FinancialReportKpis summary={summary} isLoading={false} />);

    expect(screen.getByText("Custos lançados")).toBeTruthy();
    expect(screen.getByText("Taxas de cartão")).toBeTruthy();
    expect(page()).toContain("R$ 20,00");
    expect(page()).toContain("R$ 55,00");
  });

  it("mostra a queima de estoque pelo custo resgatado, e o prejuízo quando foi abaixo do custo", () => {
    render(<FinancialReportKpis summary={summary} isLoading={false} />);

    // O número grande é o que voltou ao caixa (371,90), não o custo inteiro
    // (412,50): abaixo do custo, só o preço volta.
    const card = screen.getByText("Queima de estoque").closest("div.p-4")!;
    expect(card.querySelector("p")!.textContent!.replace(/\u00a0/g, " ")).toBe("R$ 371,90");
    expect(page()).toContain(
      "Custo resgatado de 31 un. vendidas com margem abaixo de 10% (custo R$ 412,50, vendidas por R$ 398,00) · prejuízo de R$ 14,50",
    );
  });

  it("sem a queima na resposta (API anterior), o card não aparece", () => {
    render(<FinancialReportKpis summary={{ ...summary, stockClearance: undefined }} isLoading={false} />);

    expect(screen.queryByText("Queima de estoque")).toBeNull();
  });

  it("sem custos lançados e taxas na resposta (API anterior), os cards não aparecem", () => {
    render(
      <FinancialReportKpis
        summary={{ ...summary, expenses: undefined, cardFeesTotal: undefined }}
        isLoading={false}
      />,
    );

    expect(screen.queryByText("Custos lançados")).toBeNull();
    expect(screen.queryByText("Taxas de cartão")).toBeNull();
  });
});
