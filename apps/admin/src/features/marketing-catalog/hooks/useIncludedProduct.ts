import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { useGetCatalogSelection } from "@workspace/api-client-react";
import { includedProductFromSearch, MARKETING_CATALOG_PATH } from "../catalog-route";

/**
 * O produto que a "Sugestão inteligente" mandou para o catálogo (25/12/2026), lido da URL
 * e conferido no servidor ao abrir: se ele não pode entrar, a pessoa sabe antes de gerar.
 *
 * `product` é `null` quando a tela foi aberta pelo menu.
 */
export function useIncludedProduct() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const requested = useMemo(() => includedProductFromSearch(search), [search]);
  const { data, isLoading } = useGetCatalogSelection(requested ? [requested.productGroupId] : []);
  const item = data?.items[0];
  const card = item?.product;

  const product = useMemo(
    () => requested && { ...requested, name: card?.name ?? requested.name },
    [requested, card?.name],
  );

  return {
    product,
    selection: data,
    imageUrl: card?.imageUrl ?? undefined,
    isUausPlus: item?.isUausPlus ?? false,
    isChecking: isLoading,
    /** Tira o produto da peça. O endereço muda, a tela é a mesma. */
    remove: () => navigate(MARKETING_CATALOG_PATH, { replace: true }),
  };
}

export type IncludedProduct = ReturnType<typeof useIncludedProduct>;
