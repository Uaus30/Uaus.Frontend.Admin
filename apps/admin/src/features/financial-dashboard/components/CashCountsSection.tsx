import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, ConfirmDialog, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { CashCountDto } from "@workspace/api-client-react";
import type { CashCountState } from "../hooks/useCashCount";
import { shortStamp } from "../lib/cash-count";

interface CashCountsSectionProps {
  state: CashCountState;
}

/** Sobra em verde, falta em vermelho, igual neutro — as cores da modal. */
function differenceTone(value: number): string {
  if (value > 0) return "text-emerald-700 dark:text-emerald-400";
  if (value < 0) return "text-red-700 dark:text-red-400";
  return "text-muted-foreground";
}

/**
 * CashCountsSection
 *
 * As conferências de caixa do mês nos lançamentos da Carteira (29/11/2026): quando,
 * quanto foi contado e a diferença, com o motivo. Só a última de um mês aberto
 * tem lixeira — as seguintes partem do ajuste dela. Sem conferência, a seção
 * some.
 */
export function CashCountsSection({ state }: CashCountsSectionProps) {
  const [toDelete, setToDelete] = useState<CashCountDto | null>(null);
  const items = state.counts?.items ?? [];
  if (items.length === 0) return null;

  return (
    <section className="space-y-2" data-testid="cash-counts">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
        Conferências de caixa
      </h3>
      <ul className="divide-y divide-border/60 text-sm">
        {items.map((count) => (
          <li key={count.id} className="flex items-center justify-between gap-3 py-1.5">
            <span className="min-w-0">
              <span className="block truncate">
                <span className="tabular-nums text-muted-foreground">{shortStamp(count.countedAt)}</span>{" "}
                Contado <span className="tabular-nums">{formatCurrency(count.countedTotal)}</span>
              </span>
              {count.notes && (
                <span className="block truncate text-xs text-muted-foreground">{count.notes}</span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <span className={cn("tabular-nums font-medium", differenceTone(count.adjustmentAmount))}>
                {count.adjustmentAmount > 0 ? "+" : count.adjustmentAmount < 0 ? "− " : ""}
                {formatCurrency(Math.abs(count.adjustmentAmount))}
              </span>
              {count.canDelete && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  onClick={() => setToDelete(count)}
                  aria-label="Excluir a conferência"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(aberto) => !aberto && setToDelete(null)}
        title="Excluir a conferência?"
        description="O ajuste de caixa dela sai da carteira. Para corrigir uma contagem errada, exclua e conte de novo."
        itemName={toDelete ? `Contado ${formatCurrency(toDelete.countedTotal)}` : undefined}
        confirmLabel="Excluir conferência"
        destructive
        onConfirm={async () => {
          if (toDelete) await state.deleteCount(toDelete);
        }}
      />
    </section>
  );
}
