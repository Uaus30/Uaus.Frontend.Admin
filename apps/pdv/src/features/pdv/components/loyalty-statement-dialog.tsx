import { Loader2, Printer, ScrollText } from "lucide-react";
import { useGetLoyaltyStatement } from "@workspace/api-client-react";
import { printLoyaltyStatement, resolveStoreInfo } from "@workspace/receipt";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  LoyaltyHistory,
  LoyaltyRewardBadges,
  LoyaltyStampSlots,
} from "@workspace/ui";
import { formatShortDate } from "@workspace/core";
import { useCompanySettings } from "@/hooks/use-company-settings";
import { useLoyaltyStore } from "../hooks/use-loyalty";
import { toStampLine, toStatementView } from "../lib/loyalty-text";

/**
 * O extrato do cartão (a segunda via). Resolve o cartão de papel perdido ou
 * esquecido: o operador carimba um novo conferindo por aqui, ou imprime na
 * impressora do caixa.
 *
 * Desde 07/12/2026 é o mesmo extrato do admin (`@workspace/ui`): o cartão em
 * estrelas no alto, aparecendo uma a uma, os prêmios em selo e o histórico com
 * o que cada linha fez no saldo. O papel impresso não mudou.
 */
export function LoyaltyStatementDialog() {
  const customerId = useLoyaltyStore((state) => state.statementCustomerId);
  const showStatement = useLoyaltyStore((state) => state.showStatement);
  const { settings } = useCompanySettings();
  const { data, isLoading, isError } = useGetLoyaltyStatement(customerId, {
    query: { staleTime: 0, retry: false },
  });

  const card = data?.card;
  const view = data ? toStatementView(data) : null;

  const print = () => {
    if (!data || !view) return;
    void printLoyaltyStatement({
      customerName: data.customerName,
      stamps: data.stamps.map(toStampLine),
      stampsRequired: card?.stampsRequired ?? 0,
      expiresAt: card?.expiresAt,
      rewardLines: view.rewards.map((reward) => reward.text),
      printedAt: new Date(),
      store: resolveStoreInfo(settings),
    });
  };

  return (
    <Dialog open={customerId !== null} onOpenChange={(open) => !open && showStatement(null)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card p-6 shadow-2xl sm:max-w-[460px]">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <ScrollText className="h-5 w-5 text-primary" /> Extrato do cartão
        </DialogTitle>
        <DialogDescription className="text-xs">
          {data
            ? `${data.customerName}${card ? ` · válido até ${formatShortDate(card.expiresAt)}` : ""}`
            : "A via oficial é a digital."}
        </DialogDescription>

        {isLoading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
        {isError && (
          <p className="text-sm text-destructive">Não foi possível ler o extrato. Confira a internet.</p>
        )}

        {data && view && (
          <div className="space-y-4 text-sm">
            {card && (
              <div className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 text-center">
                <LoyaltyStampSlots slots={view.slots} animateIn />
                <p className="font-semibold">
                  {card.stamps} de {card.stampsRequired} carimbos
                </p>
                {view.progress && <p className="text-xs text-muted-foreground">{view.progress}</p>}
                {view.cardNote && (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">{view.cardNote}</p>
                )}
              </div>
            )}

            <LoyaltyRewardBadges rewards={view.rewards} />

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Histórico
              </p>
              {view.entries.length === 0 ? (
                <p className="text-muted-foreground">Nenhum carimbo ainda.</p>
              ) : (
                <LoyaltyHistory entries={view.entries} />
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" className="gap-2" onClick={print} disabled={!data}>
            <Printer className="h-4 w-4" /> Imprimir extrato
          </Button>
          <Button onClick={() => showStatement(null)}>Fechar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
