/** O custo unitário anterior: um valor só quando `min` e `max` são iguais. */
export type PreviousCost = { min: number; max: number };

/**
 * O custo unitário da última entrada (`costPrice`) do que está sendo comprado,
 * para comparar com o unitário final da compra.
 *
 * Com grade, valem as variações com quantidade: a que não foi comprada não entra
 * na comparação. Sem nenhuma preenchida — produto simples, ou grade ainda em
 * branco —, valem todas. Variações com custos diferentes viram uma faixa, e não
 * uma média: a média é um número que nunca foi pago.
 *
 * @returns `null` quando nenhuma delas teve entrada com custo.
 */
export function previousUnitCost(
  variations: readonly { productId: number; cost: number }[],
  items: readonly { productId: number; quantity: number }[],
): PreviousCost | null {
  const bought = new Set(items.filter((item) => item.quantity > 0).map((item) => item.productId));
  const chosen = variations.filter((variation) => bought.has(variation.productId));
  const costs = (chosen.length > 0 ? chosen : variations)
    .map((variation) => variation.cost)
    .filter((cost) => cost > 0);

  return costs.length > 0 ? { min: Math.min(...costs), max: Math.max(...costs) } : null;
}
