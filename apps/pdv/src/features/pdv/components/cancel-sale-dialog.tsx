import { useState } from "react";
import type { PaymentMethodDto, SaleDto } from "@workspace/api-client-react";
import { planCancellation } from "../lib/sale-history";
import { ConfirmActionDialog } from "./confirm-action-dialog";
import { RefundFields } from "./refund-fields";

type CancelSaleDialogProps = {
  /** A venda escolhida no histórico; nula com o diálogo fechado. */
  sale: SaleDto | null;
  paymentMethods: PaymentMethodDto[];
  onDismiss: () => void;
  /** Recebe a forma da devolução quando a venda já teve item devolvido. */
  onConfirm: (refundPaymentMethodId: number | null) => void;
};

/**
 * Cancelar uma venda já registrada devolve estoque e apaga faturamento, e não tem
 * desfazer. A pergunta é obrigatória, e diz quanto dinheiro sai da gaveta.
 */
export function CancelSaleDialog({ sale, paymentMethods, onDismiss, onConfirm }: CancelSaleDialogProps) {
  const [method, setMethod] = useState<{ saleId: number; id: number } | null>(null);
  const plan = sale ? planCancellation(sale) : null;
  const methodId = sale && method?.saleId === sale.id ? method.id : null;
  const asksMethod = plan !== null && plan.partial && plan.money > 0;

  return (
    <ConfirmActionDialog
      open={sale !== null}
      onOpenChange={(open) => !open && onDismiss()}
      title={
        plan?.partial ? `Cancelar o restante da venda #${sale?.id}?` : `Cancelar a venda #${sale?.id ?? ""}?`
      }
      description={plan?.description ?? ""}
      confirmLabel="Sim, cancelar venda"
      cancelLabel="Voltar"
      confirmDisabled={asksMethod && methodId === null}
      onConfirm={() => onConfirm(asksMethod ? methodId : null)}
    >
      {asksMethod && sale && (
        <RefundFields
          paymentMethods={paymentMethods}
          paymentMethodId={methodId}
          onPaymentMethodChange={(id) => setMethod({ saleId: sale.id, id })}
        />
      )}
    </ConfirmActionDialog>
  );
}
