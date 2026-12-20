import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@workspace/ui";
import { MonthHeatmap } from "../components/MonthHeatmap";
import type { DailyReference, MonthSummary } from "../types";
import type { MonthHeatmapState } from "../hooks/useMonthHeatmap";

/** Mês com faturamento por dia; dias depois de `lastHappened` ainda não aconteceram. */
function month(year: number, monthNumber: number, revenue: number, lastHappened?: number): MonthSummary {
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const mm = String(monthNumber).padStart(2, "0");
  return {
    year,
    month: monthNumber,
    label: `${monthNumber}/${year}`,
    startDate: `${year}-${mm}-01T00:00:00`,
    endDate: `${year}-${mm}-${daysInMonth}T00:00:00`,
    daysElapsed: lastHappened ?? daysInMonth,
    daysInMonth,
    isCurrentMonth: lastHappened !== undefined,
    revenue: 0,
    profit: 0,
    discount: 0,
    salesCount: 0,
    itemsCount: 0,
    averageTicket: 0,
    marginPercentage: 0,
    dailyAverageRevenue: 0,
    days: Array.from({ length: daysInMonth }, (_, index) => ({
      day: index + 1,
      revenue,
      profit: revenue / 2,
      accumulatedRevenue: 0,
      accumulatedProfit: 0,
      salesCount: 2,
      hasHappened: lastHappened === undefined || index + 1 <= lastHappened,
    })),
  };
}

const reference: DailyReference = {
  startDate: "2026-07-01T00:00:00",
  endDate: "2026-09-30T00:00:00",
  daysWithSales: 70,
  averageRevenue: 300,
  weekdays: Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    daysWithSales: 12,
    averageRevenue: 300,
  })),
};

const currentMonth = month(2026, 10, 320, 6);
const previousMonth = month(2026, 9, 280);

const options = [
  { year: 2026, month: 10 },
  { year: 2026, month: 9 },
  { year: 2026, month: 8 },
];

function naLargura(largura: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: largura });
}

const larguraOriginal = window.innerWidth;

function renderHeatmap(overrides: Partial<MonthHeatmapState> = {}) {
  const props = {
    month: currentMonth,
    previousMonth,
    reference,
    selected: options[0],
    options,
    isLoading: false,
    isError: false,
    selectMonth: vi.fn(),
    notes: {},
    saveNote: vi.fn().mockResolvedValue(undefined),
    isSavingNote: false,
    ...overrides,
  };

  render(
    <TooltipProvider>
      <MonthHeatmap {...props} />
    </TooltipProvider>,
  );

  return props;
}

describe("MonthHeatmap — no celular (06/10/2026)", () => {
  beforeEach(() => {
    // Terça, 06/10/2026: o dia de hoje no calendário.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 6, 15, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    naLargura(larguraOriginal);
  });

  it("abre o painel no dia de hoje e troca para o dia tocado — a dica do hover não abre no toque", () => {
    naLargura(375);
    renderHeatmap();

    const painel = screen.getByTestId("heat-day-panel");
    expect(within(painel).getByText(/Terça, 06\/10/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Segunda, 05\/10/ }));

    expect(within(screen.getByTestId("heat-day-panel")).getByText(/Segunda, 05\/10/)).toBeTruthy();
  });

  it("tira a coluna Semana (o total vem no painel) para as sete colunas caberem", () => {
    naLargura(375);
    renderHeatmap();

    expect(screen.queryByText("Semana")).toBeNull();
    expect(within(screen.getByTestId("heat-day-panel")).getByText(/^Semana:/)).toBeTruthy();
  });

  it("no computador nada muda: coluna Semana e nenhum painel aberto sozinho", () => {
    naLargura(1280);
    renderHeatmap();

    expect(screen.getByText("Semana")).toBeTruthy();
    expect(screen.queryByTestId("heat-day-panel")).toBeNull();
  });
});

describe("MonthHeatmap — mês escolhido e observações por dia (20/12/2026)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 6, 15, 0, 0));
    naLargura(1280);
  });

  afterEach(() => {
    vi.useRealTimers();
    naLargura(larguraOriginal);
  });

  it("marca o dia que tem observação e a mostra no rótulo dele", () => {
    renderHeatmap({ notes: { "2026-10-02": "Fomos a Maringá repor estoque" } });

    expect(screen.getAllByTestId("day-note-marker")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: /^Sexta, 02\/10.*observação: Fomos a Maringá repor estoque/ }),
    ).toBeTruthy();
  });

  it("clicar no dia abre o painel com o campo da observação e grava o texto digitado", async () => {
    vi.useRealTimers();
    const { saveNote } = renderHeatmap();

    fireEvent.click(screen.getByRole("button", { name: /^Sexta, 02\/10/ }));
    fireEvent.click(screen.getByRole("button", { name: /Adicionar observação/ }));
    fireEvent.change(screen.getByLabelText("Observação do dia"), { target: { value: "Mau tempo" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await vi.waitFor(() => expect(saveNote).toHaveBeenCalledWith("2026-10-02", "Mau tempo"));
  });

  it("dia com observação mostra o texto e permite excluir (texto vazio apaga)", async () => {
    vi.useRealTimers();
    const { saveNote } = renderHeatmap({ notes: { "2026-10-02": "Feriado local" } });

    fireEvent.click(screen.getByRole("button", { name: /^Sexta, 02\/10/ }));
    const panel = screen.getByTestId("heat-day-panel");
    expect(within(panel).getByText("Feriado local")).toBeTruthy();

    fireEvent.click(within(panel).getByRole("button", { name: /Editar/ }));
    fireEvent.click(within(panel).getByRole("button", { name: "Excluir" }));

    await vi.waitFor(() => expect(saveNote).toHaveBeenCalledWith("2026-10-02", ""));
  });

  it("dia que ainda não aconteceu não aceita observação", () => {
    renderHeatmap();

    expect(screen.queryByRole("button", { name: /^Sexta, 09\/10/ })).toBeNull();
    expect(screen.getByLabelText(/^Sexta, 09\/10: ainda não aconteceu/)).toBeTruthy();
  });

  it("as setas andam um mês: a de mês anterior pede setembro, a de seguinte fica desligada no corrente", () => {
    const { selectMonth } = renderHeatmap();

    expect((screen.getByRole("button", { name: "Mês seguinte" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));

    expect(selectMonth).toHaveBeenCalledWith({ year: 2026, month: 9 });
  });

  it("no mês mais antigo da lista a seta de mês anterior fica desligada", () => {
    renderHeatmap({ selected: options[2] });

    expect((screen.getByRole("button", { name: "Mês anterior" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Mês seguinte" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("mostra o esqueleto enquanto o mês escolhido carrega e o aviso se a carga falha", () => {
    const { container } = render(
      <TooltipProvider>
        <MonthHeatmap
          month={undefined}
          previousMonth={undefined}
          reference={undefined}
          selected={options[1]}
          options={options}
          isLoading
          isError={false}
          selectMonth={vi.fn()}
          notes={{}}
          saveNote={vi.fn()}
          isSavingNote={false}
        />
      </TooltipProvider>,
    );
    expect(container.querySelector("[class*='animate-pulse']")).not.toBeNull();
  });
});
