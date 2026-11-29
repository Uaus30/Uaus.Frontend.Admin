import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PurchaseBudgetDto } from "@workspace/api-client-react";
import { WalletCards } from "../WalletCards";

/** Novembro de 2026 até o dia 26 (plano, seção 3.3), com compras acima da cota. */
function carteira(overrides: Partial<PurchaseBudgetDto> = {}): PurchaseBudgetDto {
  return {
    openingWorkingCapital: 0,
    openingRetainedProfit: 0,
    costOfSales: 3789.26,
    contributionsToWorkingCapital: 0,
    reinvestments: 0,
    purchasesPaid: 2751.68,
    workingCapital: 1037.58,
    overPurchase: 0,
    fixedCosts: 864.9,
    expenses: 0,
    cardFees: 27.99,
    cashAdjustments: 0,
    costs: 892.89,
    costsCovered: 892.89,
    costsUncovered: 0,
    grossProfit: 2511.87,
    availableProfit: 1618.98,
    ...overrides,
  } as PurchaseBudgetDto;
}

afterEach(() => cleanup());

describe("WalletCards — as três contas da carteira", () => {
  it("mostra Capital de Giro, Custos do mês e Lucro disponível com os valores do servidor", () => {
    render(<WalletCards budget={carteira()} isLoading={false} />);

    expect(screen.getByLabelText(/Capital de Giro: R\$\s*1\.037,58/)).toBeTruthy();
    expect(screen.getByLabelText(/Custos do mês: R\$\s*892,89/)).toBeTruthy();
    expect(screen.getByLabelText(/Lucro disponível: R\$\s*1\.618,98/)).toBeTruthy();
    expect(screen.getByText("Todos cobertos pelo lucro")).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Custos cobertos" }).getAttribute("aria-valuenow")).toBe(
      "100",
    );
  });

  it("compras acima da cota: o Capital de Giro fica negativo e o cartão avisa", () => {
    render(
      <WalletCards
        budget={carteira({ workingCapital: -962.42, overPurchase: 962.42, availableProfit: 656.56 })}
        isLoading={false}
      />,
    );

    expect(screen.getByText(/As compras passaram R\$\s*962,42 da cota/)).toBeTruthy();
  });

  it("custos ainda não cobertos dizem quanto falta", () => {
    render(
      <WalletCards
        budget={carteira({ costsCovered: 300, costsUncovered: 592.89, availableProfit: 0 })}
        isLoading={false}
      />,
    );

    expect(screen.getByText(/Faltam R\$\s*592,89 para cobrir/)).toBeTruthy();
    expect(screen.getByText("Ainda paga recompras e custos")).toBeTruthy();
  });

  it("o aporte nos custos aparece na conta do lucro, para ela fechar", () => {
    render(
      <WalletCards
        budget={carteira({ contributionsToCosts: 600, costs: 1500, grossProfit: 1000, availableProfit: 100 })}
        isLoading={false}
      />,
    );

    expect(screen.getByText("Aportes nos custos")).toBeTruthy();
  });
});
