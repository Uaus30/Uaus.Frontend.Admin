import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FinancialReportSummaryDto } from "@workspace/api-client-react";
import { MonthNumbersCard } from "../MonthNumbersCard";

/** Dezembro de 2026 até o dia 10, só com o que o cartão lê do resumo. */
function resumo(overrides: Partial<FinancialReportSummaryDto> = {}): FinancialReportSummaryDto {
  return {
    grossSales: 3460.6,
    discountsTotal: 164.25,
    itemDiscountsTotal: 87,
    promotionDiscountsTotal: 61,
    couponDiscountsTotal: 0,
    writeOffs: { totalCost: 11.22, totalQuantity: 1, byReason: [] },
    inventoryAdjustments: { shortageCost: 0, shortageQuantity: 0, surplusCost: 16, net: 16 },
    stockClearance: {
      cost: 245.3,
      recoveredCost: 241.8,
      revenue: 251.4,
      profit: 6.1,
      quantity: 18,
      marginThresholdPercent: 10,
    },
    ...overrides,
  } as FinancialReportSummaryDto;
}

const page = () => (document.body.textContent ?? "").replace(/\u00a0/g, " ");

afterEach(() => cleanup());

describe("MonthNumbersCard — queima de estoque (10/12/2026)", () => {
  it("mostra o custo resgatado do mês e o lucro que ficou", () => {
    render(<MonthNumbersCard summary={resumo()} isLoadingSummary={false} />);

    // O valor da linha é o custo resgatado (241,80); o custo inteiro vai na dica.
    const linha = screen.getByText("Queima de estoque").closest("a")!;
    expect(linha.textContent!.replace(/\u00a0/g, " ")).toContain("R$ 241,80");
    expect(page()).toContain(
      "custo resgatado de 18 un. com margem abaixo de 10% (custo R$ 245,30) · lucro de R$ 6,10",
    );
  });

  it("diz quando não houve queima, em vez de um zero mudo", () => {
    render(
      <MonthNumbersCard
        summary={resumo({
          stockClearance: {
            cost: 0,
            recoveredCost: 0,
            revenue: 0,
            profit: 0,
            quantity: 0,
            marginThresholdPercent: 10,
          },
        })}
        isLoadingSummary={false}
      />,
    );

    expect(page()).toContain("nada vendido com margem abaixo de 10%");
  });

  it("sem a queima na resposta (API anterior), a linha não aparece", () => {
    render(<MonthNumbersCard summary={resumo({ stockClearance: undefined })} isLoadingSummary={false} />);

    expect(screen.queryByText("Queima de estoque")).toBeNull();
  });
});
