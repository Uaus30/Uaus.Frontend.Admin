import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type {
  InventoryDashboardDto,
  PurchaseBudgetDto,
  StockCountSummaryDto,
} from "@workspace/api-client-react";
import { InventoryKpis } from "../InventoryKpis";
import { InvestedVsSoldChart } from "../InvestedVsSoldChart";
import { DepartmentStock, StockAge } from "../StockBreakdowns";
import { StalledStock, StockCountHealth } from "../StockHealthCards";

beforeAll(() => {
  // O ResponsiveContainer do Recharts mede pelo ResizeObserver, que o jsdom não tem.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

const painel: InventoryDashboardDto = {
  generatedAt: "2026-12-10T15:00:00",
  stockCost: 37552.76,
  stockSaleValue: 98000,
  potentialProfit: 60447.24,
  potentialMarginPercent: 61.7,
  stockUnits: 4210,
  skus: 972,
  groups: 897,
  offCatalogStockCost: 320,
  offCatalogSkus: 4,
  costOfSales90Days: 18000,
  months: [],
  stockHistory: [],
  departments: [],
  ageBands: [],
  stalled: { groups: 0, stockCost: 0, sharePercent: 0, items: [] },
};

describe("InventoryKpis", () => {
  it("mostra custo e venda, e o Capital de Giro da Carteira com o link para ela", () => {
    render(
      <InventoryKpis
        dashboard={painel}
        budget={{ workingCapital: 1500, stockDays: 190 } as PurchaseBudgetDto}
      />,
    );

    expect(screen.getByTestId("kpi-stock-cost").textContent).toMatch(/37\.552,76/);
    expect(screen.getByTestId("kpi-stock-cost").textContent).toMatch(/320,00 em rascunho ou inativo/);
    expect(screen.getByTestId("kpi-profit").textContent).toContain("61,7%");
    expect(screen.getByTestId("kpi-stock-days").textContent).toContain("190 dias");
    expect(screen.getByRole("link", { name: /o mesmo da Carteira/ }).getAttribute("href")).toBe(
      "/financeiro/painel",
    );
  });

  it("sem a Carteira, os dois cartões dela mostram traço; capital negativo avisa", () => {
    const { rerender } = render(<InventoryKpis dashboard={painel} budget={undefined} />);
    expect(screen.getByTestId("kpi-working-capital").textContent).toContain("—");
    expect(screen.getByTestId("kpi-stock-days").textContent).toContain("—");

    rerender(<InventoryKpis dashboard={painel} budget={{ workingCapital: -80 } as PurchaseBudgetDto} />);
    expect(screen.getByText(/compras passaram da cota/)).toBeTruthy();
  });
});

describe("InvestedVsSoldChart", () => {
  it("resume o período e troca os meses", () => {
    const onSelect = vi.fn();
    render(
      <InvestedVsSoldChart
        months={[
          { month: "2026-11", isCurrentMonth: false, invested: 1000, costOfSales: 600, revenue: 1500 },
          { month: "2026-12", isCurrentMonth: true, invested: 0, costOfSales: 150, revenue: 400 },
        ]}
        selected={6}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText(/de compra a mais que a venda/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "12 meses" }));
    expect(onSelect).toHaveBeenCalledWith(12);
  });

  it("sem compra nem venda, o estado vazio no lugar do gráfico", () => {
    render(<InvestedVsSoldChart months={[]} selected={6} onSelect={vi.fn()} />);

    expect(screen.getByText("Sem compra nem venda no período.")).toBeTruthy();
  });
});

describe("quebras do estoque", () => {
  it("departamento traz a participação e os dias que o estoque dura", () => {
    render(
      <DepartmentStock
        departments={[
          {
            departmentId: 1,
            name: "Casa",
            stockCost: 20000,
            stockSaleValue: 50000,
            stockUnits: 900,
            groups: 300,
            sharePercent: 53.3,
            costOfSales90Days: 9000,
            stockDays: 200,
          },
          {
            departmentId: 2,
            name: "Festa",
            stockCost: 500,
            stockSaleValue: 900,
            stockUnits: 40,
            groups: 12,
            sharePercent: 1.3,
            costOfSales90Days: 0,
          },
        ]}
      />,
    );

    expect(screen.getByText(/300 produtos · dura 200 dias no ritmo atual/)).toBeTruthy();
    expect(screen.getByText(/sem venda nos últimos 90 dias/)).toBeTruthy();
  });

  it("idade usa o rótulo do servidor", () => {
    render(
      <StockAge
        bands={[
          { band: "upTo30", label: "Até 30 dias", stockCost: 8000, stockUnits: 400, sharePercent: 21.3 },
          {
            band: "opening",
            label: "Da abertura (até 31/08/2026)",
            stockCost: 20000,
            stockUnits: 2000,
            sharePercent: 53.3,
          },
        ]}
      />,
    );

    expect(screen.getByText("Da abertura (até 31/08/2026)")).toBeTruthy();
    expect(screen.getByTestId("stock-age").textContent).toContain("21,3%");
  });
});

describe("parados e conferência", () => {
  it("parado mostra o total e quem nunca vendeu", () => {
    render(
      <StalledStock
        stalled={{
          groups: 2,
          stockCost: 62,
          sharePercent: 4.1,
          items: [
            { productGroupId: 9, name: "VASO", stock: 5, stockCost: 50 },
            { productGroupId: 4, name: "LAÇO", stock: 3, stockCost: 12, lastSaleAt: "2026-08-12T15:00:00" },
          ],
        }}
      />,
    );

    expect(screen.getByTestId("stalled-summary").textContent).toMatch(
      /2 produtos · R\$\s*62,00 a custo \(4,1% do estoque\)/,
    );
    expect(screen.getByText(/nunca vendeu/)).toBeTruthy();
    expect(screen.getByText(/última venda em 12\/08/)).toBeTruthy();
  });

  it("conferência mostra a cobertura e o último mês", () => {
    const resumo: StockCountSummaryDto = {
      upToDateDays: 90,
      totalGroups: 897,
      upToDateGroups: 120,
      pendingGroups: 777,
      stockCost: 37552.76,
      upToDateStockCost: 5000,
      coveragePercent: 13.3,
      countedTodayGroups: 4,
      dailyGoal: 12,
      months: [
        {
          month: "2026-12",
          countedSkus: 40,
          matchedSkus: 30,
          accuracyPercent: 75,
          shortageQuantity: 6,
          shortageCost: 30,
          surplusQuantity: 1,
          surplusCost: 4,
        },
      ],
    };
    render(<StockCountHealth summary={resumo} />);

    expect(screen.getByTestId("stock-count-health").textContent).toContain("13,3%");
    expect(screen.getByText(/Em dez\/26: 40 contagens, 75,0% bateram/)).toBeTruthy();
    expect(screen.getByText(/Acertos do mês: falta de R\$\s*30,00 e sobra de R\$\s*4,00\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Conferir/ }).getAttribute("href")).toBe("/estoque/conferencia");
  });

  it("uma contagem que bateu não aparece colada à sobra de outro ajuste", () => {
    // Caso da dev em 10/12/2026: a contagem bateu, e a sobra veio de um ajuste
    // manual do mês. Na mesma frase, lia-se "1 contagens, 100,0% bateram · sobra".
    const resumo: StockCountSummaryDto = {
      upToDateDays: 90,
      totalGroups: 896,
      upToDateGroups: 24,
      pendingGroups: 872,
      stockCost: 37442.57,
      upToDateStockCost: 1463.57,
      coveragePercent: 3.9,
      countedTodayGroups: 1,
      dailyGoal: 12,
      months: [
        {
          month: "2026-12",
          countedSkus: 1,
          matchedSkus: 1,
          accuracyPercent: 100,
          shortageQuantity: 0,
          shortageCost: 0,
          surplusQuantity: 1,
          surplusCost: 16,
        },
      ],
    };
    render(<StockCountHealth summary={resumo} />);

    const texto = screen.getByTestId("stock-count-health").textContent ?? "";
    expect(texto).toContain("Em dez/26: 1 contagem, 100,0% bateram.");
    expect(texto).not.toContain("contagens");
    expect(texto).not.toMatch(/bateram\s*·/);
    expect(texto).toMatch(/Acertos do mês: sobra de R\$\s*16,00\./);
    expect(texto).not.toContain("falta de");
  });
});
