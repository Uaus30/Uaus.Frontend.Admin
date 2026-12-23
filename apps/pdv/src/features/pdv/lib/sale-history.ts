import {
  enumCode,
  PAYMENT_STATUS,
  SALE_RETURN_SITUATION,
  SALE_RETURN_SITUATION_LABEL,
  saleCancellationBlock,
  type SaleDto,
} from "@workspace/api-client-react";
import { cancellationRefund, formatCurrency, formatShortDate, toDateKey } from "@workspace/core";

/** O que o operador pode fazer com uma venda do histórico, e o selo dela. */
export interface SaleHistoryState {
  cancelled: boolean;
  /** "Devolvida", "Devolução parcial"…; nulo sem devolução. */
  returnLabel: string | null;
  /** Por que não dá para editar; nulo quando dá. */
  editBlock: string | null;
  /** Por que não dá para cancelar; nulo quando dá. */
  cancelBlock: string | null;
}

/**
 * As regras das ações do histórico, num lugar só (22/12/2026).
 *
 * Reimprimir e devolver são de qualquer operador: o cliente que volta é atendido
 * por quem estiver no balcão. Editar e cancelar ficam com o autor da venda; a
 * venda sem autor (de antes da coluna existir) é liberada.
 *
 * @param today `yyyy-MM-dd`, no horário da loja.
 */
export function describeSaleHistory(
  sale: SaleDto,
  { currentUserId, today = toDateKey(new Date()) }: { currentUserId: number | null; today?: string },
): SaleHistoryState {
  const cancelled = enumCode(sale.paymentStatus, PAYMENT_STATUS) === PAYMENT_STATUS.Cancelled;
  const situation = enumCode(sale.returnSituation, SALE_RETURN_SITUATION) ?? SALE_RETURN_SITUATION.None;
  const mine = sale.userId == null || currentUserId == null || sale.userId === currentUserId;
  const notMine = `Venda registrada por ${sale.userName || "outro operador"}: só quem registrou pode editar ou cancelar.`;

  const cancellation = saleCancellationBlock(sale, today);

  return {
    cancelled,
    returnLabel: SALE_RETURN_SITUATION_LABEL[situation] ?? null,
    editBlock: cancelled
      ? "Venda cancelada."
      : !mine
        ? notMine
        : (sale.storeCreditDiscount ?? 0) > 0
          ? "Venda paga com vale-troca não se edita."
          : (sale.returns?.length ?? 0) > 0
            ? "Venda com devolução não se edita."
            : sale.createdAt.slice(0, 10) !== today
              ? "Só a venda de hoje se edita no caixa."
              : null,
    cancelBlock:
      cancellation === "settled"
        ? "Não há mais o que cancelar nesta venda."
        : !mine
          ? notMine
          : cancellation === "expired"
            ? `O prazo para cancelar acabou em ${formatShortDate(sale.cancellableUntil!)}. Use a devolução.`
            : null,
  };
}

/** Os itens numa linha: "2x Fone, 1x Capa". */
export function summarizeItems(sale: SaleDto): string {
  return (sale.items ?? [])
    .map((item) => `${item.quantity}x ${item.productName || `Produto #${item.productId}`}`)
    .join(", ");
}

/** O que o operador precisa saber antes de cancelar. */
export interface CancellationPlan {
  /** Já houve devolução: só o resto é cancelado, e a forma do dinheiro é escolhida. */
  partial: boolean;
  money: number;
  description: string;
}

export function planCancellation(sale: SaleDto): CancellationPlan {
  const partial = enumCode(sale.returnSituation, SALE_RETURN_SITUATION) === SALE_RETURN_SITUATION.Partial;
  const credits = (sale.storeCredits ?? []).map((credit) => credit.code).join(" e ");

  if (partial) {
    const { money, credit } = cancellationRefund(sale);
    return {
      partial,
      money,
      description: [
        "Os itens já devolvidos ficam como estão; o restante volta ao estoque.",
        money > 0 ? `Devolva ${formatCurrency(money)} ao cliente.` : "",
        credit > 0 ? `${formatCurrency(credit)} voltam em um vale-troca novo.` : "",
        "Esta ação é irreversível.",
      ]
        .filter(Boolean)
        .join(" "),
    };
  }

  const methods = (sale.payments ?? []).map((payment) => payment.paymentMethodName).filter(Boolean);
  const how = methods.length > 0 ? ` (${methods.join(" + ")})` : "";
  return {
    partial,
    money: sale.total,
    description: [
      `A venda de ${formatCurrency(sale.total)} deixa de valer, os itens voltam ao estoque e o faturamento do dia é reduzido.`,
      sale.total > 0 ? `Devolva ${formatCurrency(sale.total)} ao cliente${how}.` : "",
      credits ? `O vale-troca ${credits} volta a valer.` : "",
      "Esta ação é irreversível.",
    ]
      .filter(Boolean)
      .join(" "),
  };
}
