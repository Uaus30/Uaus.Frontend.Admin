import { formatBrasiliaDateTime } from "./format";
import { formatCurrency, round2 } from "./money";
import { returnableQuantity, returnValue, type ReturnableItem, type SaleReturnDraft } from "./sale-return";

/**
 * A devolução já escrita para a tela (22/12/2026). O PDV e o admin mostram as
 * mesmas frases, e o `@workspace/ui` só as desenha.
 */

/** Uma linha do formulário de devolução. */
export interface SaleReturnLineView {
  id: number;
  name: string;
  /** "2 un · pago R$ 20,00", ou por que não dá para devolver. */
  detail: string;
  /** Quantas ainda podem voltar; zero desliga a linha. */
  max: number;
  quantity: number;
  /** Quanto as unidades marcadas valem; vazio sem nada marcado. */
  value: string;
}

/** As linhas do formulário, com o que o operador já marcou. */
export function describeReturnLines(
  draft: SaleReturnDraft,
  items: ReadonlyArray<ReturnableItem & { productId: number; productName?: string | null }>,
): SaleReturnLineView[] {
  return items.map((item) => {
    const max = returnableQuantity(item);
    const quantity = Math.min(draft.quantities[item.id] ?? 0, max);
    const paid = `pago ${formatCurrency(item.paidAmount ?? 0)}`;
    const detail =
      max === 0
        ? "Já devolvido"
        : max < item.quantity
          ? `Restam ${max} de ${item.quantity} · ${paid}`
          : `${item.quantity} un · ${paid}`;

    return {
      id: item.id,
      name: item.productName || `Produto #${item.productId}`,
      detail,
      max,
      quantity,
      value: quantity > 0 ? formatCurrency(returnValue(item, quantity)) : "",
    };
  });
}

/** O recorte de uma devolução da API que a lista mostra. */
export interface SaleReturnLike {
  id: number;
  /** Enum `SaleReturnKind`: nome ou número. */
  kind: string | number | null | undefined;
  /** Enum `SaleReturnStatus`: nome ou número. */
  status: string | number | null | undefined;
  occurredAt: string;
  userName?: string | null;
  amount: number;
  notes?: string | null;
  canUndo: boolean;
  storeCredit?: { code: string; statusName: string; redeemedSaleId?: number | null } | null;
  items: ReadonlyArray<{
    productName?: string | null;
    productId: number;
    quantity: number;
    reasonName: string;
  }>;
}

/** Uma devolução pronta para a lista. */
export interface SaleReturnEntryView {
  id: number;
  title: string;
  amount: string;
  items: string[];
  notes: string | null;
  creditCode: string | null;
  /** "Em aberto", "Usado na venda #123". */
  creditStatus: string | null;
  undone: boolean;
  canUndo: boolean;
}

const isCancellation = (kind: string | number | null | undefined) =>
  kind === 2 || kind === "SaleCancellation";
const isUndone = (status: string | number | null | undefined) => status === 2 || status === "Undone";

/** As devoluções de uma venda, na ordem em que vieram. */
export function describeSaleReturns(returns: ReadonlyArray<SaleReturnLike> = []): SaleReturnEntryView[] {
  return returns.map((entry) => {
    const undone = isUndone(entry.status);
    const what = isCancellation(entry.kind) ? "Cancelamento do restante" : "Devolução";
    const credit = entry.storeCredit;

    return {
      id: entry.id,
      title: [
        `${what}${undone ? " desfeita" : ""}`,
        formatBrasiliaDateTime(entry.occurredAt),
        entry.userName?.trim(),
      ]
        .filter(Boolean)
        .join(" · "),
      amount: formatCurrency(entry.amount),
      items: entry.items.map(
        (item) =>
          `${item.quantity}x ${item.productName || `Produto #${item.productId}`} (${item.reasonName.toLowerCase()})`,
      ),
      notes: entry.notes?.trim() || null,
      creditCode: credit?.code ?? null,
      creditStatus: credit
        ? credit.redeemedSaleId
          ? `${credit.statusName} na venda #${credit.redeemedSaleId}`
          : credit.statusName
        : null,
      undone,
      canUndo: entry.canUndo && !undone,
    };
  });
}

/** O que o cancelamento devolve ao cliente numa venda que já teve devolução. */
export interface CancellationRefund {
  /** Sai em dinheiro (ou na forma escolhida). */
  money: number;
  /** A parte que tinha sido paga com vale volta como vale. */
  credit: number;
}

/**
 * Quanto falta devolver ao cancelar o que restou da venda. O dinheiro nunca
 * passa do que ENTROU por ela, menos o que já saiu trocando vale por dinheiro:
 * é o mesmo teto da API.
 */
export function cancellationRefund(sale: {
  total: number;
  /** O que já saiu em dinheiro, inclusive pelas sobras dos vales. */
  refundedAmount?: number;
  items?: ReadonlyArray<ReturnableItem>;
  returns?: ReadonlyArray<{ storeCredit?: { refundedAmount: number } | null }>;
}): CancellationRefund {
  const remaining = round2(
    (sale.items ?? []).reduce((sum, item) => sum + returnValue(item, returnableQuantity(item)), 0),
  );
  // Pelas devoluções só se vê o vale original; o dinheiro da sobra está no total.
  const alreadyRefunded =
    sale.refundedAmount ??
    (sale.returns ?? []).reduce((sum, entry) => sum + (entry.storeCredit?.refundedAmount ?? 0), 0);
  const money = Math.min(remaining, Math.max(0, round2(sale.total - alreadyRefunded)));
  return { money, credit: round2(remaining - money) };
}
