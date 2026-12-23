import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { useGetSaleDetails, type SaleDto, type SaleReturnDto } from "@workspace/api-client-react";
import {
  describeApiError,
  describeReturnLines,
  describeSaleReturns,
  draftDestination,
  draftReturnTotal,
  formatBrasiliaDateTime,
  formatCurrency,
  returnableQuantity,
  SALE_RETURN_DESTINATION_OPTIONS,
  SALE_RETURN_REASON,
  SALE_RETURN_REASON_OPTIONS,
} from "@workspace/core";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  SaleReturnForm,
  SaleReturnList,
  StoreCreditTicket,
} from "@workspace/ui";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useSaleReturn } from "../hooks/use-sale-return";
import { useSaleReturnDialog } from "../hooks/use-store-credit";
import { StoreCreditActions } from "./store-credit-actions";

type SaleReturnDialogProps = {
  onChanged: () => Promise<void> | void;
  /** O vale entrou no carrinho: o histórico sai da frente. */
  onUseNow: () => void;
};

/**
 * Trocar ou devolver itens de uma venda, pelo histórico do PDV (22/12/2026).
 *
 * Três toques no caso comum: o item, o motivo e "Gerar vale". O código aparece
 * grande e "Usar agora" já o põe na compra nova.
 */
export function SaleReturnDialog({ onChanged, onUseNow }: SaleReturnDialogProps) {
  const { saleId, open, seq, close } = useSaleReturnDialog();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden border-border bg-card p-0 sm:max-w-[560px]">
        {saleId !== null && (
          <SaleReturnBody
            key={seq}
            saleId={saleId}
            onChanged={onChanged}
            onClose={close}
            onUseNow={() => {
              close();
              onUseNow();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SaleReturnBody({
  saleId,
  onChanged,
  onClose,
  onUseNow,
}: SaleReturnDialogProps & { saleId: number; onClose: () => void }) {
  const [registered, setRegistered] = useState<SaleReturnDto | null>(null);
  // Sempre do servidor, e sem reler sozinho: outro caixa pode ter devolvido um
  // item, e uma releitura no meio do preenchimento apagaria o que foi marcado.
  const { data, error, isFetching } = useGetSaleDetails(saleId, {
    query: { staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false },
  });

  return (
    <>
      <header className="border-b border-border/50 bg-primary/10 p-5 pr-12">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <RotateCcw className="h-5 w-5 text-primary" /> Trocar ou devolver
        </DialogTitle>
        <DialogDescription>
          Venda #{saleId}
          {data ? ` · ${formatBrasiliaDateTime(data.createdAt)} · ${formatCurrency(data.total)}` : ""}
        </DialogDescription>
      </header>

      {registered ? (
        <SaleReturnDone saleReturn={registered} sale={data} onClose={onClose} onUseNow={onUseNow} />
      ) : isFetching ? (
        <div className="p-10">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        </div>
      ) : error || !data ? (
        <p className="p-6 text-sm text-destructive" role="alert">
          {error ? describeApiError(error) : "Venda não encontrada."} A devolução precisa de internet.
        </p>
      ) : (
        <SaleReturnContent sale={data} onChanged={onChanged} onRegistered={setRegistered} onClose={onClose} />
      )}
    </>
  );
}

function SaleReturnContent({
  sale,
  onChanged,
  onRegistered,
  onClose,
}: {
  sale: SaleDto;
  onChanged: () => Promise<void> | void;
  onRegistered: (saleReturn: SaleReturnDto) => void;
  onClose: () => void;
}) {
  const { items, draft, setDraft, problem, saving, submit, undo } = useSaleReturn({
    sale,
    onRegistered,
    onChanged,
  });
  const entries = describeSaleReturns(sale.returns);
  const canReturn = items.some((item) => returnableQuantity(item) > 0);

  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {entries.length > 0 && (
          <section className="space-y-2">
            <p className="text-sm font-semibold">Devoluções desta venda</p>
            <SaleReturnList entries={entries} onUndo={(id) => void undo(id)} busy={saving} />
          </section>
        )}
        {canReturn ? (
          <SaleReturnForm
            lines={describeReturnLines(draft, items)}
            onQuantityChange={(id, quantity) =>
              setDraft((current) => ({ ...current, quantities: { ...current.quantities, [id]: quantity } }))
            }
            reasonOptions={SALE_RETURN_REASON_OPTIONS}
            reason={draft.reason}
            onReasonChange={(reason) => setDraft((current) => ({ ...current, reason }))}
            destinationOptions={SALE_RETURN_DESTINATION_OPTIONS}
            destination={draftDestination(draft)}
            onDestinationChange={(destination) => setDraft((current) => ({ ...current, destination }))}
            notes={draft.notes}
            onNotesChange={(notes) => setDraft((current) => ({ ...current, notes }))}
            notesRequired={draft.reason === SALE_RETURN_REASON.Other}
            disabled={saving}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Todos os itens desta venda já foram devolvidos.</p>
        )}
      </div>

      <footer className="flex items-center justify-between gap-3 border-t border-border/50 bg-muted/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{problem && canReturn ? problem : "Valor do vale"}</p>
          <p className="font-mono text-xl font-bold">{formatCurrency(draftReturnTotal(draft, items))}</p>
        </div>
        {canReturn ? (
          <Button
            className="h-12 gap-2 px-6 font-bold"
            disabled={problem !== null || saving}
            onClick={() => void submit()}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Gerar vale
          </Button>
        ) : (
          <Button onClick={onClose}>Fechar</Button>
        )}
      </footer>
    </>
  );
}

function SaleReturnDone({
  saleReturn,
  sale,
  onClose,
  onUseNow,
}: {
  saleReturn: SaleReturnDto;
  sale: SaleDto | undefined;
  onClose: () => void;
  onUseNow: () => void;
}) {
  const applyStoreCredit = usePdvStore((state) => state.applyStoreCredit);
  const editing = usePdvStore((state) => state.editingSaleId !== null);
  const credit = saleReturn.storeCredit;

  if (!credit) {
    return (
      <div className="space-y-4 p-5">
        <p className="text-sm">
          Devolução registrada. O cliente não pagou nada por este item, então não há vale a gerar.
        </p>
        <Button className="w-full" onClick={onClose}>
          Fechar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-y-auto p-5">
      <StoreCreditTicket
        code={credit.code}
        amount={formatCurrency(credit.amount)}
        hint="Sem validade. Vale uma vez, no campo de cupom."
      >
        <StoreCreditActions
          code={credit.code}
          amount={credit.amount}
          saleId={saleReturn.saleId}
          issuedAt={credit.issuedAt}
          customerName={sale?.customerName}
        />
      </StoreCreditTicket>
      <div className="flex gap-2">
        <Button variant="outline" className="h-12 flex-1" onClick={onClose}>
          O cliente leva o vale
        </Button>
        <Button
          className="h-12 flex-1 font-bold"
          autoFocus
          disabled={editing}
          title={editing ? "Conclua ou descarte a edição da venda antes de usar o vale" : undefined}
          onClick={() => {
            applyStoreCredit({ code: credit.code, amount: credit.amount });
            onUseNow();
          }}
        >
          Usar agora
        </Button>
      </div>
    </div>
  );
}
