import React, { useState } from "react";
import { Ban, Loader2 } from "lucide-react";
import {
  Button,
  ChoiceChips,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
} from "@workspace/ui";
import { enumCode, SALE_RETURN_SITUATION, useGetSaleDetails } from "@workspace/api-client-react";
import { cancellationRefund, describeApiError, formatCurrency, formatDate } from "@workspace/core";
import type { SaleToCancel } from "../types";

/** Menos que isso não explica nada ("x", "ok"). */
const MIN_REASON_LENGTH = 3;

type CancelSaleDialogProps = {
  /** A venda a cancelar; nulo fecha o diálogo. */
  sale: SaleToCancel | null;
  cancelling: boolean;
  /** Aviso de que a venda é de um mês com fechamento financeiro, que fica desatualizado. */
  closedPeriodNotice?: string | null;
  onClose: () => void;
  /** A forma da devolução só vem quando a venda já teve item devolvido. */
  onConfirm: (reason: string, refundPaymentMethodId?: number) => void;
  /** Formas de pagamento, para dizer como o dinheiro volta. */
  paymentMethods?: ReadonlyArray<{ id: number; name: string }>;
};

/**
 * Cancelar a venda, com motivo obrigatório (decisão do dono, 06/10/2026: "uma
 * venda registrada jamais pode ser excluída, sempre deverá no máximo ser
 * cancelada e com motivo informado").
 *
 * Substitui o "Remover venda", que apagava a venda do histórico. O texto diz o
 * que o cancelamento faz — a venda fica, marcada; o estoque volta; sai do
 * faturamento —, para ninguém cancelar achando que apaga.
 */
export function CancelSaleDialog({
  sale,
  cancelling,
  closedPeriodNotice,
  onClose,
  onConfirm,
  paymentMethods = [],
}: CancelSaleDialogProps) {
  return (
    <Dialog open={sale !== null} onOpenChange={(open) => !open && !cancelling && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        {/* `key`: outra venda começa com o motivo em branco. */}
        {sale && (
          <CancelSaleForm
            key={sale.id}
            sale={sale}
            cancelling={cancelling}
            closedPeriodNotice={closedPeriodNotice}
            onClose={onClose}
            onConfirm={onConfirm}
            paymentMethods={paymentMethods}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CancelSaleForm({
  sale,
  cancelling,
  closedPeriodNotice,
  onClose,
  onConfirm,
  paymentMethods = [],
}: Omit<CancelSaleDialogProps, "sale"> & { sale: SaleToCancel }) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  // Venda que já teve devolução: cancela-se só o resto, e o dinheiro que volta é
  // outro. Os valores por item só o detalhe tem (22/12/2026).
  const partial = enumCode(sale.returnSituation, SALE_RETURN_SITUATION) === SALE_RETURN_SITUATION.Partial;
  const { data: details, error: detailsError } = useGetSaleDetails(partial ? sale.id : undefined);
  const refund = partial && details ? cancellationRefund(details) : null;
  const [methodId, setMethodId] = useState<number | null>(null);
  const asksMethod = refund !== null && refund.money > 0;
  const valid =
    trimmed.length >= MIN_REASON_LENGTH &&
    (!partial || (refund !== null && (!asksMethod || methodId !== null)));
  const numero = `#${sale.id.toString().padStart(4, "0")}`;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        if (asksMethod && methodId !== null) onConfirm(trimmed, methodId);
        else onConfirm(trimmed);
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 font-display text-xl">
          <Ban className="h-5 w-5 text-destructive" /> Cancelar a venda {numero}
        </DialogTitle>
        <DialogDescription>
          {partial
            ? `${formatDate(sale.createdAt)} — ${formatCurrency(sale.total)}. Os itens já devolvidos ficam como estão. O restante volta ao estoque e sai do faturamento com a data de hoje. Não dá para desfazer.`
            : `${formatDate(sale.createdAt)} — ${formatCurrency(sale.total)}. A venda continua no histórico, marcada como cancelada: o estoque dos itens volta, ela sai do faturamento e do lucro, e cupom, vale-troca e carimbo de fidelidade, se houver, são estornados. O valor pago é devolvido ao cliente em dinheiro ou por estorno. Não dá para desfazer.`}
        </DialogDescription>
      </DialogHeader>

      {closedPeriodNotice && (
        // Âmbar, o "atenção" da casa, como o aviso da data.
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          {closedPeriodNotice}
        </p>
      )}

      {partial && detailsError && (
        <p role="alert" className="text-sm text-destructive">
          {describeApiError(detailsError, "Não foi possível ver quanto falta devolver desta venda.")}
        </p>
      )}
      {refund && (
        <div className="space-y-2 rounded-lg border border-border/50 p-3">
          <p className="text-sm font-medium">
            {asksMethod
              ? `Devolva ${formatCurrency(refund.money)} ao cliente. Como o dinheiro volta?`
              : "Não há dinheiro a devolver."}
          </p>
          {asksMethod && (
            <ChoiceChips
              label="Forma da devolução"
              options={paymentMethods.map((method) => ({ value: method.id, label: method.name }))}
              value={methodId}
              allowDeselect={false}
              onChange={(value) => setMethodId(value)}
            />
          )}
          {refund.credit > 0 && (
            <p className="text-xs text-muted-foreground">
              {formatCurrency(refund.credit)} tinham sido pagos com vale e voltam em um vale-troca novo.
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="cancel-sale-reason" className="text-sm font-medium">
          Motivo do cancelamento
        </label>
        <Textarea
          id="cancel-sale-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Ex.: cliente desistiu, lançada em duplicidade, produto errado..."
          className="min-h-20 bg-background"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">Fica na observação da venda.</p>
      </div>

      <DialogFooter className="max-sm:[&>button]:flex-1">
        <Button type="button" variant="outline" onClick={onClose} disabled={cancelling}>
          Voltar
        </Button>
        <Button type="submit" variant="destructive" disabled={!valid || cancelling}>
          {cancelling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Cancelar venda
        </Button>
      </DialogFooter>
    </form>
  );
}
