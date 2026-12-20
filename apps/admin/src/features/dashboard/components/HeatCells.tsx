import React from "react";
import { MessageSquareText } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { NORMAL_DAY_POSITION, type HeatCell, type HeatWeek } from "../heatmap";
import { dayTitle } from "../heat-labels";
import { formatSignedPercent } from "../utils";
import { CHART_TOOLTIP_CLASS } from "./chart-primitives";
import { HeatDayDetails } from "./HeatDayDetails";

/** Valor curto que cabe na célula: "R$ 445", "R$ 1,2 mil". */
function cellMoney(value: number): string {
  if (value >= 1000) return `R$ ${(value / 1000).toFixed(1).replace(".", ",")} mil`;
  return `R$ ${Math.round(value)}`;
}

/**
 * Onde a tinta do número passa de escura para branca: entre `--heat-3` e
 * `--heat-4`, onde as duas empatam em contraste (ver `index.css`).
 */
const INK_SWITCH_POSITION = 3.5;

/**
 * Fundo e tinta de uma posição da escala (ver `--heat-*` no `index.css`).
 *
 * A cor entre dois pontos sai do `color-mix` em OKLab, que interpola pela
 * luminosidade percebida — em RGB o meio do caminho entre dois verdes escurece.
 */
function heatStyle(position: number | null): React.CSSProperties | undefined {
  if (position === null) return undefined;

  const index = Math.min(Math.floor(position), 4);
  const fraction = Math.round((position - index) * 100);
  const backgroundColor =
    fraction <= 0
      ? `var(--heat-${index})`
      : `color-mix(in oklab, var(--heat-${index + 1}) ${fraction}%, var(--heat-${index}))`;

  return {
    backgroundColor,
    color: position < INK_SWITCH_POSITION ? "var(--heat-ink-dark)" : "var(--heat-ink-light)",
  };
}

export function DayCell({
  cell,
  note,
  selected,
  onSelect,
}: {
  cell: HeatCell;
  /** Observação do dono sobre o dia, quando houver. */
  note?: string;
  selected: boolean;
  onSelect: (date: string) => void;
}) {
  const title = dayTitle(cell);

  if (!cell.hasHappened) {
    return (
      <div
        className="flex h-14 items-start rounded-md border border-dashed border-border/50 p-1.5"
        aria-label={`${title}: ainda não aconteceu`}
      >
        <span className="text-[10px] leading-none text-muted-foreground/60">{cell.day}</span>
      </div>
    );
  }

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>
        {/* Botão, e não só imagem: no celular a dica do Radix não abre, e tocar
            no dia é o que mostra o detalhe dele, no painel embaixo do
            calendário (06/10/2026). */}
        <button
          type="button"
          aria-label={`${title}: ${formatCurrency(cell.revenue)}${note ? ` · observação: ${note}` : ""}`}
          aria-pressed={selected}
          onClick={() => onSelect(cell.date)}
          style={heatStyle(cell.position)}
          className={cn(
            "relative flex h-14 cursor-pointer flex-col justify-between rounded-md p-1.5 text-left transition-transform hover:scale-[1.04]",
            cell.position === null && "bg-muted/40 text-muted-foreground",
            "ring-1 ring-inset ring-black/10",
            cell.isToday && "ring-2 ring-primary ring-offset-2 ring-offset-card",
            // O anel de "hoje" (o da legenda) prevalece: no celular hoje já abre
            // escolhido, e trocar a cor dele confundiria a leitura.
            selected && !cell.isToday && "ring-2 ring-foreground",
          )}
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] leading-none opacity-80">{cell.day}</span>
            <span className="flex items-center gap-1">
              {note && <MessageSquareText className="h-3 w-3" aria-hidden data-testid="day-note-marker" />}
              {cell.signal && (
                <span className="text-[10px] font-bold leading-none" aria-hidden>
                  {cell.signal === "above" ? "▲" : "▼"}
                </span>
              )}
            </span>
          </div>
          {/* Do `sm` para cima: numa célula de ~40px o valor virava "R…". */}
          <span className="hidden truncate text-xs font-semibold tabular-nums leading-none sm:block">
            {cell.revenue > 0 ? cellMoney(cell.revenue) : "—"}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className={cn(CHART_TOOLTIP_CLASS, "min-w-[200px] max-w-[280px] p-3")}>
        <HeatDayDetails cell={cell} note={note} />
      </TooltipContent>
    </Tooltip>
  );
}

export function WeekTotal({ week, isCurrent }: { week: HeatWeek; isCurrent: boolean }) {
  const lived = week.cells.some((cell) => cell?.hasHappened);
  if (!lived) return <div className="h-14" />;

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>
        <div className="flex h-14 cursor-default flex-col items-end justify-center gap-1 rounded-md bg-muted/30 px-2">
          <span className="text-xs font-semibold tabular-nums text-foreground">{cellMoney(week.total)}</span>
          {week.growth !== null && (
            <span
              className={cn(
                "text-[10px] font-medium tabular-nums",
                week.growth >= 0 ? "text-emerald-400" : "text-destructive",
              )}
            >
              {formatSignedPercent(week.growth)}
            </span>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side="left" className={cn(CHART_TOOLTIP_CLASS, "max-w-[240px] p-3 text-xs")}>
        <p className="font-semibold text-foreground">Semana: {formatCurrency(week.total)}</p>
        <p className="mt-1 text-muted-foreground">
          {week.previousTotal === null
            ? isCurrent
              ? "A comparação começa amanhã: hoje só entra depois de fechado."
              : "Sem a semana anterior nos dados para comparar."
            : isCurrent
              ? `Até ontem: ${formatCurrency(week.comparableTotal)}, contra ${formatCurrency(week.previousTotal)} nos mesmos dias da semana anterior. Hoje fica fora da comparação até fechar.`
              : `Contra ${formatCurrency(week.previousTotal)} nos mesmos dias da semana anterior.`}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}

const LEGEND_GRADIENT = `linear-gradient(to right, ${[0, 1, 2, 3, 4, 5].map((step) => `var(--heat-${step})`).join(", ")})`;

export function Legend({ referenceRevenue }: { referenceRevenue: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-muted-foreground">
      <div className="flex items-center gap-2">
        <span>Fraco</span>
        <div className="relative">
          <span className="block h-3 w-40 rounded-[3px]" style={{ background: LEGEND_GRADIENT }} />
          {/* Marca onde fica o dia normal: o meio da escala. */}
          <span
            className="absolute -top-1 h-5 w-px bg-foreground/70"
            style={{ left: `${(NORMAL_DAY_POSITION / 5) * 100}%` }}
            title={referenceRevenue > 0 ? `Dia normal: ${formatCurrency(referenceRevenue)}` : "Dia normal"}
          />
        </div>
        <span>Forte (2x o normal)</span>
      </div>
      <span>▲▼ fora do normal para o dia da semana</span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-[3px] ring-2 ring-primary ring-offset-1 ring-offset-card" /> hoje
      </span>
      <span className="flex items-center gap-1.5">
        <MessageSquareText className="h-3 w-3" aria-hidden /> tem observação
      </span>
    </div>
  );
}
