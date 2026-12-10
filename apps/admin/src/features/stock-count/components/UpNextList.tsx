import { CheckCircle2, Undo2 } from "lucide-react";
import { Button } from "@workspace/ui";
import type { StockCountGroupSummaryDto } from "../types";

interface UpNextListProps {
  items: StockCountGroupSummaryDto[];
  /** Quantos esperam contagem no filtro, contando o do cartão. */
  pendingCount: number;
  skippedCount: number;
  onClearSkipped: () => void;
  onPick: (groupId: number) => void;
}

/**
 * O que vem depois do cartão — o "carrossel" visto de lado. Tocar num deles o
 * traz para a frente (quem está na prateleira dele não precisa esperar a vez).
 */
export function UpNextList({ items, pendingCount, skippedCount, onClearSkipped, onPick }: UpNextListProps) {
  return (
    <section className="flex flex-col gap-2" aria-label="A seguir">
      {items.length > 0 && (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">A seguir</h3>
          <ul className="flex flex-col gap-1.5">
            {items.map((item) => (
              <li key={item.productGroupId}>
                <button
                  type="button"
                  onClick={() => onPick(item.productGroupId)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-border/60 bg-card px-3 py-2.5 text-left hover:bg-muted/60"
                >
                  <span className="min-w-0 truncate text-sm">{item.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.reason}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        {pendingCount} {pendingCount === 1 ? "produto espera" : "produtos esperam"} contagem neste filtro.
        {skippedCount > 0 && (
          <>
            {" "}
            {skippedCount} {skippedCount === 1 ? "pulado" : "pulados"} hoje.{" "}
            <Button
              type="button"
              variant="link"
              className="h-auto gap-1 p-0 text-xs"
              onClick={onClearSkipped}
            >
              <Undo2 className="h-3 w-3" /> Trazer de volta
            </Button>
          </>
        )}
      </p>
    </section>
  );
}

/** Nada esperando no filtro: o estoque dali está todo em dia. */
export function QueueDone({ filtered, onShowAll }: { filtered: boolean; onShowAll: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-10 text-center">
      <CheckCircle2 className="h-10 w-10 text-emerald-600" />
      <p className="font-semibold text-emerald-800 dark:text-emerald-200">
        {filtered ? "Este departamento está em dia." : "Todo o estoque está em dia."}
      </p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Cada produto contado fica verde por 90 dias e volta à fila depois disso.
      </p>
      {filtered && (
        <Button type="button" variant="outline" onClick={onShowAll}>
          Ver todos os departamentos
        </Button>
      )}
    </div>
  );
}
