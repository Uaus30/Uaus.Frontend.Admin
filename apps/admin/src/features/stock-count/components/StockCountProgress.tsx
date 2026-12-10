import { CheckCircle2, Target } from "lucide-react";
import { Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { StockCountSummaryDto } from "../types";

interface StockCountProgressProps {
  summary: StockCountSummaryDto | undefined;
}

/**
 * Onde a conferência está, em duas linhas: a meta de hoje e quanto do estoque
 * está em dia. A meta é a conta do servidor — produtos por dia de loja aberta
 * para o estoque inteiro passar pela contagem a cada 90 dias —, e é ela que
 * transforma "conferir tudo" em "contar 12 hoje".
 */
export function StockCountProgress({ summary }: StockCountProgressProps) {
  if (!summary) return <Skeleton className="h-[74px] w-full rounded-xl" />;

  const hoje = summary.countedTodayGroups;
  const meta = Math.max(1, summary.dailyGoal);
  const bateu = hoje >= meta;
  const largura = Math.min(100, Math.round((hoje / meta) * 100));

  return (
    <div className="rounded-xl border border-border/60 bg-card px-4 py-3" data-testid="stock-count-progress">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          {bateu ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
          ) : (
            <Target className="h-4 w-4 text-primary" aria-hidden />
          )}
          Hoje: {hoje} de {meta}
          {bateu && (
            <span className="font-normal text-emerald-700 dark:text-emerald-300"> · meta batida</span>
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {summary.pendingGroups} esperando · {summary.upToDateGroups} em dia
        </p>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Meta de hoje"
        aria-valuenow={hoje}
        aria-valuemin={0}
        aria-valuemax={meta}
      >
        <div
          className={`h-full rounded-full transition-all ${bateu ? "bg-emerald-500" : "bg-primary"}`}
          style={{ width: `${largura}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        <strong className="text-foreground">{summary.coveragePercent.toLocaleString("pt-BR")}%</strong> do
        estoque em dia ({formatCurrency(summary.upToDateStockCost)} de {formatCurrency(summary.stockCost)} a
        custo)
      </p>
    </div>
  );
}
