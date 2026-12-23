import { TicketCheck } from "lucide-react";
import type { PaymentMethodDto } from "@workspace/api-client-react";
import { formatCurrency, type StoreCreditSplit } from "@workspace/core";
import { ChoiceChips } from "@workspace/ui";
import { useLeftoverChoice } from "../hooks/use-store-credit";
import { RefundFields } from "./refund-fields";

const LEFTOVER_OPTIONS = [
  { value: "credit", label: "Vale novo" },
  { value: "money", label: "Devolver em dinheiro" },
] as const;

/**
 * O vale-troca no pagamento: quanto ele abateu e, se a compra foi menor, para
 * onde vai a sobra. Quando ele cobre tudo, toma o lugar das formas de pagamento.
 */
export function CheckoutStoreCredit({
  split,
  paymentMethods,
}: {
  split: StoreCreditSplit;
  paymentMethods: PaymentMethodDto[];
}) {
  const choice = useLeftoverChoice();
  if (split.used.length === 0) return null;
  const codes = split.used.map((credit) => credit.code).join(" + ");

  return (
    <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
      <p className="flex items-start gap-2 text-sm">
        <TicketCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <span>
          Vale <span className="font-mono font-bold">{codes}</span>: {formatCurrency(split.usedTotal)}
          {split.due === 0 ? ". A compra está paga." : " já abatidos."}
        </span>
      </p>

      {split.leftover > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">
            Sobram {formatCurrency(split.leftover)} do vale. O que fazer com a sobra?
          </p>
          <ChoiceChips
            label="Destino da sobra"
            options={LEFTOVER_OPTIONS}
            value={choice.inMoney ? "money" : "credit"}
            allowDeselect={false}
            onChange={(value) => choice.setInMoney(value === "money")}
          />
          {choice.inMoney && (
            <RefundFields
              paymentMethods={paymentMethods}
              paymentMethodId={choice.paymentMethodId}
              onPaymentMethodChange={choice.setPaymentMethodId}
              notes={choice.notes}
              onNotesChange={choice.setNotes}
            />
          )}
        </div>
      )}
    </div>
  );
}
