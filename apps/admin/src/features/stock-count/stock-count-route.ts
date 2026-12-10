/**
 * Caminho da conferência contínua do estoque (Estoque › Conferência, 10/12/2026).
 *
 * Vive aqui, e não como string no `routes.ts`, porque vários lugares apontam
 * para ela: a rota, o botão da listagem de produtos, a tarja da tela do produto
 * e o "Contar" das Anomalias. String repetida diverge no primeiro rename.
 */
export const STOCK_COUNT_PATH = "/estoque/conferencia";

/** Parâmetro que abre a conferência direto no cartão de um produto (`?produto=12`). */
export const STOCK_COUNT_GROUP_PARAM = "produto";

/** A conferência, aberta no cartão do produto quando ele é informado. */
export function stockCountPathname(productGroupId?: number | null): string {
  if (!productGroupId || productGroupId <= 0) return STOCK_COUNT_PATH;
  return `${STOCK_COUNT_PATH}?${STOCK_COUNT_GROUP_PARAM}=${productGroupId}`;
}

/** O produto pedido na URL, ou `null`. Lixo no parâmetro vira `null`. */
export function stockCountGroupFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get(STOCK_COUNT_GROUP_PARAM));
  return Number.isInteger(value) && value > 0 ? value : null;
}
