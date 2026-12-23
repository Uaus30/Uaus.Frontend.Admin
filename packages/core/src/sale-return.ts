import { round2 } from "./money";

/**
 * A devolução de itens de uma venda, como as telas do PDV e do admin a montam
 * (22/12/2026).
 *
 * Mora aqui porque as duas telas prometem ao cliente o MESMO valor de vale, e é
 * o valor que a API grava: a conta espelha `SaleReturnMath` do backend.
 */

/** Motivos da devolução. Espelha o enum `SaleReturnReason` da API. */
export const SALE_RETURN_REASON = {
  None: 0,
  Defect: 1,
  NotSuitable: 2,
  Gift: 3,
  WrongProduct: 4,
  Other: 5,
  /** Gravado só pelo cancelamento da venda que já teve devolução. */
  SaleCancelled: 6,
} as const;

/** Para onde vai a peça. Espelha o enum `SaleReturnDestination` da API. */
export const SALE_RETURN_DESTINATION = { None: 0, Stock: 1, Loss: 2 } as const;

/** Os motivos que o operador escolhe, na ordem dos botões: o mais comum primeiro. */
export const SALE_RETURN_REASON_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: SALE_RETURN_REASON.Defect, label: "Defeito" },
  { value: SALE_RETURN_REASON.NotSuitable, label: "Não serviu ou não gostou" },
  { value: SALE_RETURN_REASON.Gift, label: "Presente trocado" },
  { value: SALE_RETURN_REASON.WrongProduct, label: "Produto errado" },
  { value: SALE_RETURN_REASON.Other, label: "Outro" },
];

/** Os dois destinos da peça, nas palavras do balcão. */
export const SALE_RETURN_DESTINATION_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: SALE_RETURN_DESTINATION.Stock, label: "Volta ao estoque" },
  { value: SALE_RETURN_DESTINATION.Loss, label: "Perda" },
];

/**
 * O destino sugerido pelo motivo: peça com defeito não volta para a prateleira.
 * O operador pode mudar — o "defeito" às vezes é só a embalagem.
 */
export function defaultReturnDestination(reason: number): number {
  return reason === SALE_RETURN_REASON.Defect ? SALE_RETURN_DESTINATION.Loss : SALE_RETURN_DESTINATION.Stock;
}

/** Um item da venda, no que importa para devolver. Os campos do `SaleItemDto`. */
export interface ReturnableItem {
  id: number;
  quantity: number;
  /** Unidades já devolvidas antes. */
  returnedQuantity?: number | null;
  /** O que o cliente pagou pela linha, sem a parte dela nos descontos da venda. */
  paidAmount?: number | null;
  /** Quanto já voltou ao cliente por esta linha. */
  returnedAmount?: number | null;
}

/** Quantas unidades da linha ainda podem ser devolvidas. */
export function returnableQuantity(item: ReturnableItem): number {
  return Math.max(0, item.quantity - (item.returnedQuantity ?? 0));
}

/**
 * Quanto o cliente recebe por devolver `quantity` unidades da linha.
 *
 * Pelo acumulado, e não "pago ÷ unidades" a cada vez: três unidades de R$ 10,00
 * devolvidas uma a uma somariam R$ 9,99.
 */
export function returnValue(item: ReturnableItem, quantity: number): number {
  if (item.quantity <= 0 || quantity <= 0) return 0;
  const accumulated = round2(
    ((item.paidAmount ?? 0) * ((item.returnedQuantity ?? 0) + quantity)) / item.quantity,
  );
  return round2(Math.max(0, accumulated - (item.returnedAmount ?? 0)));
}

/** A devolução em preenchimento. Um motivo e um destino para tudo o que voltou. */
export interface SaleReturnDraft {
  /** Unidades devolvidas por item da venda; ausente é zero. */
  quantities: Readonly<Record<number, number>>;
  reason: number | null;
  /** Nulo enquanto o operador não mexeu: vale o sugerido pelo motivo. */
  destination: number | null;
  notes: string;
}

export const EMPTY_SALE_RETURN_DRAFT: SaleReturnDraft = {
  quantities: {},
  reason: null,
  destination: null,
  notes: "",
};

/**
 * O rascunho com que a tela abre. Venda com uma unidade só para devolver já vem
 * marcada: não há o que escolher.
 */
export function initialSaleReturnDraft(items: ReadonlyArray<ReturnableItem>): SaleReturnDraft {
  const open = items.filter((item) => returnableQuantity(item) > 0);
  if (open.length !== 1 || returnableQuantity(open[0]) !== 1) return EMPTY_SALE_RETURN_DRAFT;
  return { ...EMPTY_SALE_RETURN_DRAFT, quantities: { [open[0].id]: 1 } };
}

/** O destino que vale: o escolhido, ou o sugerido pelo motivo. */
export function draftDestination(draft: SaleReturnDraft): number | null {
  if (draft.destination !== null) return draft.destination;
  return draft.reason === null ? null : defaultReturnDestination(draft.reason);
}

/** O valor do vale que esta devolução vai gerar. */
export function draftReturnTotal(draft: SaleReturnDraft, items: ReadonlyArray<ReturnableItem>): number {
  return round2(items.reduce((sum, item) => sum + returnValue(item, draft.quantities[item.id] ?? 0), 0));
}

/** O que falta preencher, em palavras para o botão explicar; nulo quando está pronto. */
export function describeReturnProblem(
  draft: SaleReturnDraft,
  items: ReadonlyArray<ReturnableItem>,
): string | null {
  if (!items.some((item) => (draft.quantities[item.id] ?? 0) > 0)) return "Marque o que o cliente trouxe";
  if (draft.reason === null) return "Escolha o motivo";
  if (draft.reason === SALE_RETURN_REASON.Other && !draft.notes.trim()) return "Descreva o motivo";
  return null;
}

/** Os itens do pedido à API, só com o que foi marcado. */
export function draftReturnItems(
  draft: SaleReturnDraft,
  items: ReadonlyArray<ReturnableItem>,
): Array<{ saleItemId: number; quantity: number; reason: number; destination: number }> {
  const reason = draft.reason;
  const destination = draftDestination(draft);
  if (reason === null || destination === null) return [];

  return items
    .map((item) => ({
      saleItemId: item.id,
      quantity: Math.min(draft.quantities[item.id] ?? 0, returnableQuantity(item)),
      reason,
      destination,
    }))
    .filter((item) => item.quantity > 0);
}
