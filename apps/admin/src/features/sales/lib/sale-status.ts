import { enumCode, PAYMENT_STATUS } from "@workspace/api-client-react";
import type { EnrichedSale } from "../types";

/** A venda foi cancelada? Ela continua na lista — venda não se exclui. */
export function isCancelled(sale: Pick<EnrichedSale, "paymentStatus">): boolean {
  return enumCode(sale.paymentStatus, PAYMENT_STATUS) === PAYMENT_STATUS.Cancelled;
}
