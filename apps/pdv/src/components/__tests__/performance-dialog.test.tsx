import type { ReactElement } from "react";
import { render as renderBase, screen, within } from "@testing-library/react";
import { TooltipProvider } from "@workspace/ui";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ useGetStorePerformance: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStorePerformance: mocks.useGetStorePerformance,
}));

const { PerformanceDialog } = await import("../performance-dialog");

/** As barras do gráfico por hora têm dica, que exige o provider do `App.tsx`. */
function render(ui: ReactElement) {
  return renderBase(<TooltipProvider>{ui}</TooltipProvider>);
}

mocks.useGetStorePerformance.mockReturnValue({
  isLoading: false,
  error: null,
  data: {
    referenceDate: "2026-10-01",
    serverTime: "2026-10-01T20:00:00",
    today: { revenue: 300, salesCount: 13, averageTicket: 23.07 },
    weekdayComparison: [],
    hours: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      revenue: hour === 9 ? 120 : hour === 14 ? 180 : 0,
      salesCount: hour === 9 ? 5 : hour === 14 ? 8 : 0,
    })),
    week: { revenue: 1200 },
    month: { revenue: 5000 },
    // Outubro/2026: o dia 1 é quinta; só o dia 1 teve venda e o 2 tem observação.
    monthDays: Array.from({ length: 31 }, (_, index) => ({
      day: index + 1,
      revenue: index === 0 ? 300 : 0,
      salesCount: index === 0 ? 13 : 0,
      hasHappened: index === 0,
      note: index === 1 ? "Fomos a Maringá repor estoque" : undefined,
    })),
  },
});

describe("Desempenho", () => {
  it("mostra o bloco verde de clientes do período", () => {
    render(
      <PerformanceDialog
        open
        onOpenChange={vi.fn()}
        identifiedSales={{
          total: 13,
          identified: 4,
          anonymous: 9,
          observed: 6,
          firstPurchases: 1,
          vouchersHandedOut: 3,
        }}
        identifiedPeriodLabel="Neste turno"
      />,
    );

    const block = screen.getByRole("region", { name: "Clientes — Neste turno" });
    expect(within(block).getByText("4 de 13")).toBeTruthy();
    expect(within(block).getByText("vendas com cliente identificado")).toBeTruthy();
    expect(within(block).getByText("6 de 9")).toBeTruthy();
    // Singular e plural de acordo com o número.
    expect(within(block).getByText("primeira compra na loja")).toBeTruthy();
    expect(within(block).getByText("vales de volta entregues")).toBeTruthy();
  });

  it("mostra o faturamento de hoje por hora, até a hora atual", () => {
    render(<PerformanceDialog open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Faturamento por hora")).toBeTruthy();
    // Das 8h (abertura) até as 20h do relógio do servidor.
    expect(screen.getByText("08h")).toBeTruthy();
    expect(screen.getByText("20h")).toBeTruthy();
    expect(screen.queryByText("Semana atual x anterior")).toBeNull();
  });

  it("sem venda no período, não mostra o bloco de clientes", () => {
    render(
      <PerformanceDialog
        open
        onOpenChange={vi.fn()}
        identifiedSales={{
          total: 0,
          identified: 0,
          anonymous: 0,
          observed: 0,
          firstPurchases: 0,
          vouchersHandedOut: 0,
        }}
      />,
    );

    expect(screen.queryByRole("region", { name: /Clientes/ })).toBeNull();
  });

  it("mostra o faturamento do mês dia a dia, com as observações do dono (20/12/2026)", () => {
    render(<PerformanceDialog open onOpenChange={vi.fn()} />);

    expect(screen.getByText("Faturamento por dia")).toBeTruthy();
    expect(screen.getByLabelText("Dia 1 — R$ 300,00 · 13 vendas")).toBeTruthy();
    expect(screen.getByLabelText("Dia 5 — ainda não aconteceu")).toBeTruthy();

    const notas = within(screen.getByRole("list", { name: "Observações do mês" }));
    expect(notas.getByText("02/10")).toBeTruthy();
    expect(notas.getByText("Fomos a Maringá repor estoque")).toBeTruthy();
  });

  it("numa API sem monthDays, o gráfico do mês some e o resto da modal continua", () => {
    const original = mocks.useGetStorePerformance.getMockImplementation();
    const base = mocks.useGetStorePerformance() as { data: Record<string, unknown> };
    mocks.useGetStorePerformance.mockReturnValueOnce({
      isLoading: false,
      error: null,
      data: { ...base.data, monthDays: undefined },
    });

    render(<PerformanceDialog open onOpenChange={vi.fn()} />);

    expect(screen.queryByText("Faturamento por dia")).toBeNull();
    expect(screen.getByText("Faturamento por hora")).toBeTruthy();
    if (original) mocks.useGetStorePerformance.mockImplementation(original);
  });
});
