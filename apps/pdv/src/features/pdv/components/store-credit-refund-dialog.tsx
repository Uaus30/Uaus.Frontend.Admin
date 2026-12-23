import { useState } from "react";
import { Banknote, Loader2 } from "lucide-react";
import { refundStoreCredit, type PaymentMethodDto } from "@workspace/api-client-react";
import { describeApiError, formatCurrency, isRefundNotesValid, round2 } from "@workspace/core";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, useToast } from "@workspace/ui";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useExchangeRefresh, useStoreCreditRefundDialog } from "../hooks/use-store-credit";
import { RefundFields } from "./refund-fields";

type StoreCreditRefundDialogProps = {
  paymentMethods: PaymentMethodDto[];
  /** Recarrega o caixa: o dinheiro saiu da gaveta. */
  onRefunded: () => Promise<void> | void;
};

/**
 * Devolver o vale em dinheiro (pedido do dono, 22/12/2026): o vale aplicado sem
 * nenhum produto no carrinho e o FINALIZAR com valor NEGATIVO e justificativa.
 * É o caminho do cliente que não quer outro produto, e é para ser raro.
 */
export function StoreCreditRefundDialog(props: StoreCreditRefundDialogProps) {
  const open = useStoreCreditRefundDialog((state) => state.open);
  const close = useStoreCreditRefundDialog((state) => state.close);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-card p-6 sm:max-w-[480px]">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <Banknote className="h-5 w-5 text-primary" /> Devolver em dinheiro
        </DialogTitle>
        <DialogDescription>
          Sem produto no carrinho, o valor do vale sai do caixa e volta para o cliente.
        </DialogDescription>
        <RefundContent {...props} onDone={close} />
      </DialogContent>
    </Dialog>
  );
}

function RefundContent({
  paymentMethods,
  onRefunded,
  onDone,
}: StoreCreditRefundDialogProps & { onDone: () => void }) {
  const { toast } = useToast();
  const refresh = useExchangeRefresh();
  const credits = usePdvStore((state) => state.storeCredits);
  const removeStoreCredit = usePdvStore((state) => state.removeStoreCredit);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const total = round2(credits.reduce((sum, credit) => sum + credit.amount, 0));
  const ready = paymentMethodId !== null && isRefundNotesValid(notes) && credits.length > 0;

  const confirm = async () => {
    if (paymentMethodId === null || !ready || saving) return;
    setSaving(true);
    let returned = 0;
    try {
      // Um de cada vez, saindo do carrinho assim que volta: se o segundo for
      // recusado, o primeiro já está pago e não pode ser devolvido de novo.
      for (const credit of credits) {
        await refundStoreCredit(credit.code, { paymentMethodId, notes: notes.trim() });
        removeStoreCredit(credit.code);
        returned = round2(returned + credit.amount);
      }
      toast({ title: "Vale devolvido", description: `Entregue ${formatCurrency(returned)} ao cliente.` });
      onDone();
    } catch (error) {
      toast({
        title: returned > 0 ? "Só uma parte foi devolvida" : "Não foi possível devolver o vale",
        description:
          returned > 0
            ? `Entregue ${formatCurrency(returned)} ao cliente. O outro vale falhou: ${describeApiError(error)}`
            : describeApiError(error),
        error,
        variant: "destructive",
        duration: 10_000,
      });
    } finally {
      setSaving(false);
      await refresh();
      await onRefunded();
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {credits.map((credit) => `Vale ${credit.code}`).join(" + ")}
        </p>
        <p className="font-mono text-3xl font-bold text-destructive">- {formatCurrency(total)}</p>
      </div>

      <RefundFields
        paymentMethods={paymentMethods}
        paymentMethodId={paymentMethodId}
        onPaymentMethodChange={setPaymentMethodId}
        notes={notes}
        onNotesChange={setNotes}
      />

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone} disabled={saving}>
          Voltar
        </Button>
        <Button className="gap-2 font-bold" onClick={() => void confirm()} disabled={!ready || saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Devolver {formatCurrency(total)}
        </Button>
      </div>
    </div>
  );
}
