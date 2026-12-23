import type { PaymentMethodDto } from "@workspace/api-client-react";
import { ChoiceChips, Label, Textarea } from "@workspace/ui";

type RefundFieldsProps = {
  paymentMethods: PaymentMethodDto[];
  paymentMethodId: number | null;
  onPaymentMethodChange: (id: number) => void;
  /** Sem eles, a justificativa não é pedida (o cancelamento já tem motivo). */
  notes?: string;
  onNotesChange?: (notes: string) => void;
};

/** Como o dinheiro volta ao cliente, e por quê. */
export function RefundFields({
  paymentMethods,
  paymentMethodId,
  onPaymentMethodChange,
  notes,
  onNotesChange,
}: RefundFieldsProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">Como o dinheiro volta?</p>
        <ChoiceChips
          label="Forma da devolução"
          options={paymentMethods.map((method) => ({ value: method.id, label: method.name }))}
          value={paymentMethodId}
          allowDeselect={false}
          onChange={(value) => value !== null && onPaymentMethodChange(value)}
        />
      </div>
      {onNotesChange && (
        <div className="space-y-1.5">
          <Label htmlFor="refund-notes">Justificativa</Label>
          <Textarea
            id="refund-notes"
            rows={2}
            maxLength={500}
            value={notes ?? ""}
            placeholder="Ex.: cliente não quis outro produto"
            onChange={(event) => onNotesChange(event.target.value)}
          />
        </div>
      )}
    </div>
  );
}
