/** Caminho do catálogo de divulgação (Marketing › Catálogo). */
export const MARKETING_CATALOG_PATH = "/marketing/catalogo";

/** O produto que a peça tem de levar, vindo de outra tela. */
export interface IncludedProductRef {
  productGroupId: number;
  name: string;
}

/**
 * O catálogo já com um produto garantido na peça (25/12/2026): é para onde leva a
 * "Sugestão inteligente" do Início.
 *
 * O produto viaja na URL, e não em estado de tela, para o F5 e o voltar não o perderem.
 * O nome vai junto só para a tela já nascer com ele escrito; quem manda é o id.
 */
export function catalogForProductPath(productGroupId: number, productName?: string): string {
  const query = new URLSearchParams({ produto: String(productGroupId) });
  if (productName?.trim()) query.set("nome", productName.trim());
  return `${MARKETING_CATALOG_PATH}?${query.toString()}`;
}

/** O produto pedido na URL, ou `null`. Lixo no parâmetro vira `null`. */
export function includedProductFromSearch(search: string): IncludedProductRef | null {
  const params = new URLSearchParams(search);
  const id = Number(params.get("produto"));
  if (!Number.isInteger(id) || id <= 0) return null;
  return { productGroupId: id, name: params.get("nome")?.trim() || "O produto da sugestão" };
}
