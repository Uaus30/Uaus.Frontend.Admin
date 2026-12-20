import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Skeleton, formatDateInput } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { buildHeatGrid, indexDays, resolveReferenceRevenue } from "../heatmap";
import { monthLabel } from "../utils";
import type { MonthHeatmapState } from "../hooks/useMonthHeatmap";
import { ChartCard, ChartEmptyState } from "./chart-primitives";
import { DayNoteEditor } from "./DayNoteEditor";
import { DayCell, Legend, WeekTotal } from "./HeatCells";
import { HeatDayDetails, HeatWeekLine } from "./HeatDayDetails";
import { HeatMonthPicker } from "./HeatMonthPicker";
import { useNarrowerThan } from "@/hooks/use-narrower-than";

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

/** "julho" a partir de uma data da API (`2026-07-01T00:00:00`). */
function monthName(value: string): string {
  const [year, month] = value.split("-").map(Number);
  return monthLabel(new Date(year, month - 1, 1))
    .split("/")[0]
    .toLowerCase();
}

/** Abaixo de `sm` o calendário perde a coluna "Semana" e o valor escrito na célula. */
const COMPACT_BELOW = 640;

type MonthHeatmapProps = Pick<
  MonthHeatmapState,
  | "month"
  | "previousMonth"
  | "reference"
  | "selected"
  | "options"
  | "isLoading"
  | "isError"
  | "selectMonth"
  | "notes"
  | "saveNote"
  | "isSavingNote"
>;

/**
 * MonthHeatmap
 *
 * Faturamento de cada dia do mês num calendário de segunda a sábado, com a cor
 * pela régua de um dia "normal" e o total de cada semana na última coluna.
 *
 * É calendário, e não a faixa de 365 dias estilo GitHub, porque o mês tem pouco
 * mais de trinta dias: cabe o valor escrito em cada célula, e a leitura em linha
 * (semana contra semana) e em coluna (sábado contra sábado) sai de graça. A coluna
 * de semana substitui o antigo card "semana atual x anterior". As regras de cor,
 * seta e comparação estão em `heatmap.ts`.
 *
 * Desde 20/12/2026 o mês é escolhido num seletor (qualquer um desde a primeira
 * venda) e cada dia aceita uma observação do dono — tocar no dia abre o painel com
 * o detalhe e o campo da observação.
 */
export function MonthHeatmap({
  month,
  previousMonth,
  reference,
  selected,
  options,
  isLoading,
  isError,
  selectMonth,
  notes,
  saveNote,
  isSavingNote,
}: MonthHeatmapProps) {
  const compact = useNarrowerThan(COMPACT_BELOW);
  // O dia tocado. Sem escolha, no celular o painel abre no dia de hoje — senão o
  // calendário compacto (sem o valor nas células) não mostraria número nenhum.
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!month) return null;
    const months = previousMonth ? [previousMonth, month] : [month];
    // A régua é a mesma nos dois meses, para as cores serem comparáveis.
    const referenceRevenue = resolveReferenceRevenue(reference, months);
    const grid = buildHeatGrid(
      month,
      indexDays(months),
      reference,
      referenceRevenue,
      formatDateInput(new Date()),
    );
    return { grid, referenceRevenue };
  }, [month, previousMonth, reference]);

  const picker = (
    <HeatMonthPicker
      options={options}
      selected={selected}
      onSelect={(key) => {
        selectMonth(key);
        setSelectedDate(null);
      }}
    />
  );

  if (isError) {
    return (
      <ChartCard
        title="Faturamento por dia"
        description="Não foi possível carregar este mês."
        action={picker}
      >
        <ChartEmptyState message="Tente outro mês ou recarregue a página." />
      </ChartCard>
    );
  }

  if (isLoading || !month || !view) {
    return <Skeleton className="h-[440px] rounded-xl" />;
  }

  const { grid, referenceRevenue } = view;
  const hasHistory = reference && reference.averageRevenue > 0;
  const description = hasHistory
    ? `Cor pela régua de um dia normal: ${formatCurrency(referenceRevenue)}, a média dos dias com venda de ${monthName(reference.startDate)} a ${monthName(reference.endDate)}`
    : "Cor pela média dos dias com venda exibidos";

  const hasSales = month.days.some((day) => day.hasHappened && day.salesCount > 0);
  const template = compact
    ? `repeat(${grid.columns.length}, minmax(0, 1fr))`
    : `repeat(${grid.columns.length}, minmax(0, 1fr)) minmax(68px, 0.9fr)`;

  const todayDate = grid.weeks.flatMap((week) => week.cells).find((cell) => cell?.isToday)?.date ?? null;
  const shownDate = selectedDate ?? (compact ? todayDate : null);
  const shownWeek = shownDate
    ? grid.weeks.find((week) => week.cells.some((cell) => cell?.date === shownDate))
    : undefined;
  const shownCell = shownWeek?.cells.find((cell) => cell?.date === shownDate) ?? null;
  const toggleDay = (date: string) => setSelectedDate((current) => (current === date ? null : date));

  return (
    <ChartCard title={`Faturamento por dia · ${month.label}`} description={description} action={picker}>
      {!hasSales && month.daysElapsed > 0 && !month.isCurrentMonth ? (
        <ChartEmptyState message="Nenhuma venda neste mês." />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-1.5" style={{ gridTemplateColumns: template }}>
            {grid.columns.map((dayOfWeek) => (
              <span
                key={dayOfWeek}
                className="pb-0.5 text-center text-[11px] font-medium text-muted-foreground"
              >
                {WEEKDAY_SHORT[dayOfWeek]}
              </span>
            ))}
            {!compact && (
              <span className="pb-0.5 text-right text-[11px] font-medium text-muted-foreground">Semana</span>
            )}

            {grid.weeks.map((week, weekIndex) => {
              const isCurrent = week.cells.some((cell) => cell?.isToday);
              return (
                <React.Fragment key={weekIndex}>
                  {week.cells.map((cell, column) =>
                    cell ? (
                      <DayCell
                        key={cell.date}
                        cell={cell}
                        note={notes[cell.date]}
                        selected={cell.date === selectedDate}
                        onSelect={toggleDay}
                      />
                    ) : (
                      <div key={`empty-${column}`} className="h-14" />
                    ),
                  )}
                  {!compact && <WeekTotal week={week} isCurrent={isCurrent} />}
                </React.Fragment>
              );
            })}
          </div>
          {shownCell && shownWeek ? (
            <div
              className="relative space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3"
              data-testid="heat-day-panel"
            >
              {selectedDate !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label="Fechar o detalhe do dia"
                  className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <HeatDayDetails cell={shownCell} />
              {compact && <HeatWeekLine week={shownWeek} />}
              <DayNoteEditor
                key={shownCell.date}
                note={notes[shownCell.date]}
                isSaving={isSavingNote}
                onSave={(text) => saveNote(shownCell.date, text)}
              />
            </div>
          ) : (
            compact && (
              <p className="text-xs text-muted-foreground">
                Toque num dia para ver o faturamento, o lucro e as vendas dele.
              </p>
            )
          )}
          <Legend referenceRevenue={referenceRevenue} />
        </div>
      )}
    </ChartCard>
  );
}
