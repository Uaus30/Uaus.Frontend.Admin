import React from "react";
import type { SaleDto } from "@workspace/api-client-react";
import { describeSaleReturns, describeStoreCreditOutcome, formatCurrency } from "@workspace/core";
import { SaleReturnList } from "@workspace/ui";
import { useUndoSaleReturn } from "../hooks/useSaleReturn";

/** As devoluções da venda; a que tem o vale ainda em aberto pode ser desfeita. */
function Returns({ entries }: { entries: ReturnType<typeof describeSaleReturns> }) {
  const { undo, undoing } = useUndoSaleReturn();
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase text-muted-foreground">Trocas e devoluções</h3>
      <SaleReturnList entries={entries} onUndo={(id) => void undo(id)} busy={undoing} />
    </section>
  );
}

/** No detalhe da venda: o que foi devolvido e os vales que a pagaram (22/12/2026). */
export function SaleExchanges({ sale }: { sale: Pick<SaleDto, "returns" | "storeCredits"> }) {
  const entries = describeSaleReturns(sale.returns);
  const credits = sale.storeCredits ?? [];

  return (
    <>
      {credits.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase text-muted-foreground">Pago com vale-troca</h3>
          {credits.map((credit) => (
            <p key={credit.id} className="rounded-lg border border-border/50 px-3 py-2 text-sm">
              <span className="font-mono font-bold">{credit.code}</span> ·{" "}
              {formatCurrency(credit.redeemedAmount)}
              <span className="block text-xs text-muted-foreground">
                {describeStoreCreditOutcome(credit)}
              </span>
            </p>
          ))}
        </section>
      )}
      {entries.length > 0 && <Returns entries={entries} />}
    </>
  );
}
