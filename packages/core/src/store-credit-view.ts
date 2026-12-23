import { formatShortDate } from "./format";
import { formatCurrency } from "./money";

/** O recorte do vale-troca que a frase da situação usa. */
export interface StoreCreditLike {
  statusName: string;
  closedAt?: string | null;
  redeemedSaleId?: number | null;
  refundedAmount?: number;
  refundPaymentMethodName?: string | null;
  refundNotes?: string | null;
  leftoverCode?: string | null;
  leftoverAmount?: number | null;
  originCode?: string | null;
}

/**
 * O que aconteceu com o vale, numa frase: onde foi usado, quanto saiu em
 * dinheiro e em que vale a sobra continua (22/12/2026). A mesma no PDV e no
 * admin. Vazia no vale em aberto que não veio de outro.
 */
export function describeStoreCreditOutcome(credit: StoreCreditLike): string {
  const parts: string[] = [];
  const when = credit.closedAt ? ` em ${formatShortDate(credit.closedAt)}` : "";

  if (credit.redeemedSaleId) parts.push(`Usado na venda #${credit.redeemedSaleId}${when}`);
  if (credit.refundedAmount && credit.refundedAmount > 0) {
    const how = credit.refundPaymentMethodName ? ` (${credit.refundPaymentMethodName})` : "";
    parts.push(
      `${formatCurrency(credit.refundedAmount)} devolvidos${how}${credit.redeemedSaleId ? "" : when}`,
    );
  }
  if (credit.leftoverCode) {
    parts.push(`sobra de ${formatCurrency(credit.leftoverAmount ?? 0)} no vale ${credit.leftoverCode}`);
  }
  if (credit.originCode) parts.push(`sobra do vale ${credit.originCode}`);
  if (credit.refundNotes?.trim()) parts.push(`"${credit.refundNotes.trim()}"`);

  return parts.join(" · ");
}
