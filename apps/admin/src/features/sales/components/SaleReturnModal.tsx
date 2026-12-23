import React, { useState } from "react";
import { Loader2, Printer, RotateCcw } from "lucide-react";
import {
  useGetCompanySettings,
  useGetSaleDetails,
  type SaleDto,
  type SaleReturnDto,
} from "@workspace/api-client-react";
import {
  describeApiError,
  describeReturnLines,
  draftDestination,
  draftReturnTotal,
  formatCurrency,
  formatDate,
  returnableQuantity,
  SALE_RETURN_DESTINATION_OPTIONS,
  SALE_RETURN_REASON,
  SALE_RETURN_REASON_OPTIONS,
} from "@workspace/core";
import { printStoreCredit, resolveStoreInfo } from "@workspace/receipt";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SaleReturnForm,
  StoreCreditTicket,
  useToast,
} from "@workspace/ui";
import { useSaleReturn } from "../hooks/useSaleReturn";

type SaleReturnModalProps = {
  /** A venda com item a devolver; nulo fecha a tela. */
  saleId: number | null;
  onClose: () => void;
};

/**
 * Trocar ou devolver itens de uma venda (22/12/2026). A devolução gera um
 * vale-troca, que o cliente usa no caixa pelo campo de cupom; o destino da peça
 * (estoque ou perda) sai na mesma tela.
 */
export function SaleReturnModal({ saleId, onClose }: SaleReturnModalProps) {
  return (
    <Dialog open={saleId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-[560px]">
        {saleId !== null && <SaleReturnBody key={saleId} saleId={saleId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SaleReturnBody({ saleId, onClose }: { saleId: number; onClose: () => void }) {
  const [registered, setRegistered] = useState<SaleReturnDto | null>(null);
  // Sempre do servidor: outra pessoa pode ter devolvido um item há pouco. E sem
  // reler ao voltar para a aba, o que apagaria o que já foi marcado.
  const { data, error, isFetching } = useGetSaleDetails(saleId, {
    query: { staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false },
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 font-display text-xl">
          <RotateCcw className="h-5 w-5 text-primary" /> Trocar ou devolver
        </DialogTitle>
        <DialogDescription>
          Venda #{saleId.toString().padStart(4, "0")}
          {data ? ` · ${formatDate(data.createdAt)} · ${formatCurrency(data.total)}` : ""}
        </DialogDescription>
      </DialogHeader>

      {registered ? (
        <SaleReturnDone saleReturn={registered} sale={data} onClose={onClose} />
      ) : isFetching ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-primary" />
      ) : error || !data ? (
        <p role="alert" className="py-6 text-sm text-destructive">
          {error ? describeApiError(error) : "Venda não encontrada."}
        </p>
      ) : (
        <SaleReturnContent sale={data} onRegistered={setRegistered} onClose={onClose} />
      )}
    </>
  );
}

function SaleReturnContent({
  sale,
  onRegistered,
  onClose,
}: {
  sale: SaleDto;
  onRegistered: (saleReturn: SaleReturnDto) => void;
  onClose: () => void;
}) {
  const { items, draft, setDraft, problem, saving, submit } = useSaleReturn(sale, onRegistered);

  if (!items.some((item) => returnableQuantity(item) > 0)) {
    return (
      <p className="py-6 text-sm text-muted-foreground">Todos os itens desta venda já foram devolvidos.</p>
    );
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto py-2 pr-1">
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
      </div>
      <DialogFooter className="items-center gap-2 sm:justify-between">
        <div>
          <p className="text-xs text-muted-foreground">{problem ?? "Valor do vale"}</p>
          <p className="text-xl font-bold tabular-nums">{formatCurrency(draftReturnTotal(draft, items))}</p>
        </div>
        <div className="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Voltar
          </Button>
          <Button onClick={() => void submit()} disabled={problem !== null || saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Gerar vale
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

function SaleReturnDone({
  saleReturn,
  sale,
  onClose,
}: {
  saleReturn: SaleReturnDto;
  sale: SaleDto | undefined;
  onClose: () => void;
}) {
  const { data: companySettings } = useGetCompanySettings();
  const { toast } = useToast();
  const credit = saleReturn.storeCredit;

  return (
    <div className="space-y-4 overflow-y-auto">
      {credit ? (
        <StoreCreditTicket
          code={credit.code}
          amount={formatCurrency(credit.amount)}
          hint="Sem validade. O cliente usa uma vez, no caixa, no campo de cupom."
        >
          <Button
            variant="outline"
            onClick={() =>
              void printStoreCredit({
                code: credit.code,
                amount: credit.amount,
                issuedAt: credit.issuedAt,
                saleId: saleReturn.saleId,
                customerName: sale?.customerName,
                store: resolveStoreInfo(companySettings),
              }).catch((error: unknown) =>
                toast({
                  title: "Não foi possível abrir a impressão",
                  description: `O vale ${credit.code} está valendo. Anote o código para o cliente.`,
                  error,
                  variant: "destructive",
                }),
              )
            }
          >
            <Printer className="mr-2 h-4 w-4" /> Imprimir
          </Button>
        </StoreCreditTicket>
      ) : (
        <p className="text-sm">
          Devolução registrada. O cliente não pagou nada por este item, então não há vale a gerar.
        </p>
      )}
      <Button className="w-full" onClick={onClose}>
        Concluir
      </Button>
    </div>
  );
}
