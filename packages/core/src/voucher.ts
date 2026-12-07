/**
 * O vale de volta em palavras (07/12/2026).
 *
 * O caixa fala ao cliente quando e com que compra o vale vale; o admin mostra a
 * mesma frase ao escolher o cupom que resgata o vale. Escrita em dois lugares, a
 * prévia do admin acabaria dizendo uma coisa e o balcão outra.
 */

import { formatShortDate } from "./format";
import { formatCurrency } from "./money";

/** O prazo e o mínimo do cupom que resgata o vale (o VOLTA5), como a API os manda. */
export interface VoucherRedemption {
  /** Início do cupom, `"yyyy-MM-ddTHH:mm:ss"` sem fuso. Nulo = não há cupom do vale. */
  from: string | null;
  /** Fim do cupom. Nulo = sem prazo. */
  until: string | null;
  /** Compra mínima do cupom. Nulo ou zero = qualquer valor. */
  minimum: number | null;
}

/**
 * "Para usar de 01/01 a 28/02/2027" e "Na próxima compra a partir de R$ 30,00"
 * (pedido do dono, 07/12/2026: "a orientação deve ser clara").
 *
 * Sem cupom do vale não há prazo a prometer: só "Na próxima compra", sem
 * inventar "qualquer valor" que o cupom talvez recuse.
 */
export function describeVoucherRedemption(redemption: VoucherRedemption): {
  period: string | null;
  condition: string;
} {
  if (!redemption.from) return { period: null, condition: "Na próxima compra" };

  const condition =
    redemption.minimum !== null && redemption.minimum > 0
      ? `Na próxima compra a partir de ${formatCurrency(redemption.minimum)}`
      : "Na próxima compra, de qualquer valor";
  return { period: redeemPeriod(redemption.from, redemption.until), condition };
}

/** O ano sai uma vez só quando as duas pontas são do mesmo ano. */
function redeemPeriod(from: string, until: string | null): string {
  const start = formatShortDate(from);
  if (!until) return `Para usar a partir de ${start}`;
  const sameYear = from.slice(0, 4) === until.slice(0, 4);
  return `Para usar de ${sameYear ? start.slice(0, 5) : start} a ${formatShortDate(until)}`;
}
