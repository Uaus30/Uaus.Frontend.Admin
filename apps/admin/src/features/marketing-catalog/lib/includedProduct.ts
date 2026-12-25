import { CATALOG_THEME, type CatalogSelectionDto } from "@workspace/api-client-react";
import type { IncludedProductRef } from "../catalog-route";
import { unavailableLabel } from "./customSelection";
import type { CatalogThemeOption } from "./themes";

/**
 * Por que a peça não pode sair com o produto que veio da sugestão, ou `null`.
 *
 * Barra em vez de gerar sem ele: a pessoa chegou aqui por causa daquele produto, e uma
 * peça sem ele passaria despercebida entre nove. É a regra do Personalizado.
 *
 * A Uaus+ e os outros temas não se misturam (pedido do dono, 09/12/2026): o cabeçalho
 * padrão diz "Máximo 30". O servidor garante isso no sorteio; o produto incluído não
 * passa por ele, então a regra é conferida aqui, com o `isUausPlus` que o servidor manda:
 * as etiquetas do card são de uma variação só.
 */
export function includedBlocker(
  product: IncludedProductRef,
  selection: CatalogSelectionDto,
  theme: CatalogThemeOption | undefined,
): string | null {
  const refused = selection.unavailable.find((item) => item.productGroupId === product.productGroupId);
  if (refused) return `${product.name} não pode entrar: ${unavailableLabel(refused.reason)}.`;

  if (theme) {
    const isUausPlus = selection.items[0]?.isUausPlus ?? false;
    const isUausPlusTheme = theme.theme === CATALOG_THEME.UausPlus;
    if (isUausPlus && !isUausPlusTheme) return `${product.name} é da linha Uaus+ e só entra no tema Uaus+.`;
    if (!isUausPlus && isUausPlusTheme)
      return `${product.name} não é da linha Uaus+ e não entra no tema Uaus+.`;
  }
  return null;
}
