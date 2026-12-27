/** O pedaço do formulário que a regra toca: o preço e o último que veio do servidor. */
type PriceCarrier = { price: number; savedPrice?: number };

/** O produto como o servidor o tem agora, lido depois de uma entrada ou de uma contagem. */
export type FreshProduct = { id: number; stock: number; price: number };

/**
 * A pessoa mudou o preço NESTA tela?
 *
 * O cadastro lê o preço uma vez, na abertura, e a entrada de estoque, o
 * recebimento de uma compra ou outro aparelho podem mudá-lo depois. Mandado
 * sempre, o preço de quando a tela abriu desfazia essa mudança em silêncio: em
 * 17/09/2026 um produto voltou de R$ 5,00 para R$ 4,90 cinco segundos depois da
 * entrada, e saiu assim numa venda.
 *
 * Sem `savedPrice` — cadastro ou variação nova — o preço é sempre de quem digitou.
 */
export function isPriceEdited(item: PriceCarrier): boolean {
  return item.savedPrice === undefined || item.price !== item.savedPrice;
}

/**
 * O item com o preço que o servidor tem AGORA.
 *
 * O campo só troca se ainda mostra o último preço vindo do servidor. O que a
 * pessoa digitou e não salvou fica: é intenção, não cópia velha — a mesma regra
 * de `withReactivatedStatus`. Devolve o MESMO objeto quando nada muda, para o
 * React não renderizar à toa.
 */
export function withServerPrice<T extends PriceCarrier>(item: T, serverPrice: number | undefined): T {
  if (serverPrice === undefined) return item;

  const price = isPriceEdited(item) ? item.price : serverPrice;
  if (price === item.price && serverPrice === item.savedPrice) return item;

  return { ...item, price, savedPrice: serverPrice };
}

/** O item com o saldo e o preço frescos, quando a leitura é a dele. */
export function withFreshProduct<T extends PriceCarrier & { id: number | null; stock: number }>(
  item: T,
  fresh: FreshProduct,
): T {
  if (item.id !== fresh.id) return item;

  const priced = withServerPrice(item, fresh.price);
  return priced.stock === fresh.stock ? priced : { ...priced, stock: fresh.stock };
}

/** A mesma troca na lista de variações; devolve a MESMA lista quando nenhuma muda. */
export function withFreshProducts<T extends PriceCarrier & { id: number | null; stock: number }>(
  items: T[],
  fresh: FreshProduct,
): T[] {
  const next = items.map((item) => withFreshProduct(item, fresh));
  return next.some((item, index) => item !== items[index]) ? next : items;
}
