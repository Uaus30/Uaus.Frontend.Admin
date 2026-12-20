import { MessageSquareText } from "lucide-react";
import { formatCurrency } from "@workspace/core";
import type { PerformanceMonthDayDto } from "@workspace/api-client-react";
import { buildMonthCalendar, parseReferenceMonth } from "@/lib/month-calendar";
import { cn } from "@workspace/ui";
import { Hint } from "./hint";

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

/** Tom de cada nível: do mais fraco ao mais forte, na cor da marca. */
const LEVEL_CLASS = [
  "border border-dashed border-border/50 text-muted-foreground",
  "bg-primary/15 text-foreground",
  "bg-primary/35 text-foreground",
  "bg-primary/60 text-foreground",
  "bg-primary text-primary-foreground",
] as const;

/** Valor curto que cabe na célula: "R$ 445", "1,2 mil". */
function cellMoney(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(".", ",")} mil`;
  return `R$ ${Math.round(value)}`;
}

function dayHint(day: PerformanceMonthDayDto): string {
  if (!day.hasHappened) return `Dia ${day.day} — ainda não aconteceu`;
  const vendas = day.salesCount === 1 ? "1 venda" : `${day.salesCount} vendas`;
  return `Dia ${day.day} — ${formatCurrency(day.revenue)} · ${vendas}`;
}

export interface MonthRevenueCalendarProps {
  /** O mês corrente dia a dia; `undefined` quando a API ainda não manda o campo. */
  days: PerformanceMonthDayDto[] | undefined;
  /** `referenceDate` da resposta (hoje, no relógio da loja). */
  referenceDate: string;
}

/**
 * Faturamento por dia do mês corrente — o gráfico do painel administrativo na
 * modal de Desempenho (pedido do dono, 20/12/2026), só o mês atual e só leitura.
 *
 * Calendário em CSS, no mesmo espírito do gráfico por hora: o PDV não carrega
 * biblioteca de gráfico. A cor é relativa ao dia típico DESTE mês (a média dos dias
 * com venda): no balcão a pergunta é "o dia foi fraco ou forte?", e a régua dos três
 * meses anteriores do painel não viaja para o caixa. As observações do dono sobre
 * os dias aparecem logo abaixo — são feitas no painel, não aqui.
 */
export function MonthRevenueCalendar({ days, referenceDate }: MonthRevenueCalendarProps) {
  const month = parseReferenceMonth(referenceDate);
  if (!days || days.length === 0 || !month) return null;

  const { columns, weeks } = buildMonthCalendar(days, month);
  const notes = days.filter((day) => day.note);
  const grid = { gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` };

  return (
    <div className="space-y-3">
      <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">
        Faturamento por dia
      </p>

      <div className="grid gap-1" style={grid}>
        {columns.map((dayOfWeek) => (
          <span key={dayOfWeek} className="pb-0.5 text-center text-[10px] font-bold text-muted-foreground">
            {WEEKDAY_SHORT[dayOfWeek]}
          </span>
        ))}

        {weeks.map((week, weekIndex) =>
          week.map((cell, column) =>
            cell ? (
              <Hint key={cell.day} label={dayHint(cell)}>
                <div
                  className={cn(
                    "flex h-11 flex-col justify-between rounded-md p-1 text-left",
                    LEVEL_CLASS[cell.level],
                    !cell.hasHappened && "opacity-50",
                  )}
                  aria-label={dayHint(cell)}
                >
                  <span className="flex items-start justify-between text-[10px] leading-none opacity-80">
                    {cell.day}
                    {cell.note && <MessageSquareText className="h-2.5 w-2.5" aria-hidden />}
                  </span>
                  <span className="truncate font-mono text-[10px] font-semibold leading-none">
                    {cell.hasHappened && cell.revenue > 0 ? cellMoney(cell.revenue) : ""}
                  </span>
                </div>
              </Hint>
            ) : (
              <div key={`empty-${weekIndex}-${column}`} className="h-11" />
            ),
          ),
        )}
      </div>

      {notes.length > 0 && (
        <ul
          className="space-y-1 rounded-lg border border-border/40 bg-muted/20 p-3"
          aria-label="Observações do mês"
        >
          {notes.map((day) => (
            <li key={day.day} className="flex gap-2 text-xs">
              <span className="shrink-0 font-mono font-bold text-primary">
                {String(day.day).padStart(2, "0")}/{String(month.month).padStart(2, "0")}
              </span>
              <span className="min-w-0 break-words text-muted-foreground">{day.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
