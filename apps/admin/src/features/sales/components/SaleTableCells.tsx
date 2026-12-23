import React from "react";
import { Badge } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { enumCode, SALE_RETURN_SITUATION, SALE_RETURN_SITUATION_LABEL } from "@workspace/api-client-react";
import { isCancelled } from "../lib/sale-status";
import type { EnrichedSale } from "../types";

/** As formas de pagamento da venda — na coluna (computador) e embaixo do cliente (celular). */
export function PaymentBadges({
  sale,
  paymentMethodById,
}: {
  sale: EnrichedSale;
  paymentMethodById: Record<number, string>;
}) {
  const names = (sale.payments ?? []).map((payment) => ({
    key: String(payment.id),
    name: payment.paymentMethodName || paymentMethodById[payment.paymentMethodId] || "—",
  }));
  if ((sale.storeCreditDiscount ?? 0) > 0) names.push({ key: "store-credit", name: "Vale-troca" });
  if (names.length === 0) {
    const single =
      sale.paymentMethodName || (sale.paymentMethodId ? paymentMethodById[sale.paymentMethodId] : null);
    names.push({ key: "single", name: single || "Não informado" });
  }

  return (
    <>
      {names.map(({ key, name }) => (
        <Badge key={key} variant="outline" className="border-border/50 font-normal">
          {name}
        </Badge>
      ))}
    </>
  );
}

/**
 * O total, com o selo do que aconteceu depois da venda. Cancelada fica riscada e
 * com o nome: só a cor não diria que ela saiu do faturamento.
 */
export function SaleTotal({ sale }: { sale: EnrichedSale }) {
  const returned = SALE_RETURN_SITUATION_LABEL[enumCode(sale.returnSituation, SALE_RETURN_SITUATION)];
  if (isCancelled(sale)) {
    return (
      <span className="flex flex-col items-start gap-1">
        <span className="text-muted-foreground line-through">{formatCurrency(sale.total)}</span>
        <Badge variant="outline" className="border-destructive/40 font-normal text-destructive">
          Cancelada
        </Badge>
      </span>
    );
  }
  if (!returned) return <>{formatCurrency(sale.total)}</>;
  return (
    <span className="flex flex-col items-start gap-1">
      {formatCurrency(sale.total)}
      <Badge variant="outline" className="border-amber-500/50 font-normal text-amber-700 dark:text-amber-400">
        {returned}
      </Badge>
    </span>
  );
}
