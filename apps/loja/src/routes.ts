import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * Fonte única de rotas e navegação do site — o mesmo princípio do admin:
 * rota e menu nunca divergem porque o menu é derivado daqui.
 *
 * Sem papéis nem `publica`: TUDO no site é público e anônimo. Se um dia surgir
 * área restrita, ela não nasce aqui — nasce no admin, que já tem autorização.
 */
export interface SiteRoute {
  path: string;
  /** Presente = aparece na navegação do header/rodapé. */
  label?: string;
  component: LazyExoticComponent<ComponentType<Record<string, never>>>;
  /** Sem o cabeçalho e o rodapé do site: a página desenha a própria moldura. */
  bare?: boolean;
}

/** A pesquisa da loja. Fora do menu: só chega quem recebeu o link. */
export const SURVEY_ROUTE = "/pesquisa";

/** O endereço de uma pesquisa pela chave. A do momento responde também no endereço curto. */
export function surveyPath(surveyKey: string): string {
  return `${SURVEY_ROUTE}/${encodeURIComponent(surveyKey)}`;
}

export const ROUTES: SiteRoute[] = [
  { path: "/", label: "Início", component: lazy(() => import("@/pages/home")) },
  { path: "/produtos", label: "Produtos", component: lazy(() => import("@/pages/products")) },
  { path: "/contato", label: "Contato", component: lazy(() => import("@/pages/contact")) },
  { path: `${SURVEY_ROUTE}/:key?`, component: lazy(() => import("@/pages/survey")), bare: true },
];

/**
 * Detalhe do produto fica fora de `ROUTES` porque tem parâmetro: o tipo do
 * componente das rotas fixas é `Record<string, never>` de propósito (página não
 * recebe prop), e a página de detalhe lê o `:id` via `useParams` do wouter.
 */
export const PRODUCT_DETAIL_ROUTE = "/produtos/:id";

export const PRODUCT_DETAIL_COMPONENT = lazy(() => import("@/pages/product-detail"));

/** Monta o caminho do detalhe para links e para a mensagem de reserva. */
export function productDetailPath(productGroupId: number): string {
  return `/produtos/${productGroupId}`;
}

/**
 * Nomes dos parâmetros de filtro na URL da vitrine, em português como as rotas.
 *
 * Existem como constante, e não como string solta, porque três arquivos leem os
 * mesmos parâmetros (a vitrine, a trilha do detalhe e os chips): string digitada
 * em cada um diverge no primeiro rename, e o sintoma é filtro que some ao
 * navegar — sem erro nenhum no caminho.
 */
export const CATALOG_PARAMS = {
  department: "departamento",
  category: "categoria",
  search: "busca",
} as const;

/** Filtros da vitrine. Ausente = sem filtro; a URL é o estado. */
export interface CatalogFilters {
  departmentId?: number;
  categoryId?: number;
  search?: string;
}

/** Query string dos filtros, em ordem estável. Vazia quando não há filtro. */
export function catalogSearchParams(filters: CatalogFilters = {}): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.departmentId) params.set(CATALOG_PARAMS.department, String(filters.departmentId));
  if (filters.categoryId) params.set(CATALOG_PARAMS.category, String(filters.categoryId));

  const search = filters.search?.trim();
  if (search) params.set(CATALOG_PARAMS.search, search);

  return params;
}

/**
 * Caminho da vitrine já filtrada — o que a trilha do detalhe e os chips usam
 * como `href`. Sem filtro, devolve `/produtos` limpo, sem "?" pendurado.
 */
export function catalogPath(filters: CatalogFilters = {}): string {
  const query = catalogSearchParams(filters).toString();
  return query ? `/produtos?${query}` : "/produtos";
}

/**
 * Slugs do site antigo (Front-Loja usava rotas em inglês). Redirecionar em vez
 * de quebrar preserva link salvo e indexação existente.
 */
export const LEGACY_REDIRECTS: Record<string, string> = {
  "/products": "/produtos",
  "/contact": "/contato",
};

export const NOT_FOUND_COMPONENT = lazy(() => import("@/pages/not-found"));

/** A rota pede a tela inteira para ela (sem cabeçalho nem rodapé do site). */
export function isBareRoute(location: string): boolean {
  return ROUTES.some((route) => {
    // "/pesquisa/:key?" vale para "/pesquisa" e "/pesquisa/uaus-mais".
    const base = route.path.replace(/\/:.*$/, "");
    return route.bare === true && (location === base || location.startsWith(`${base}/`));
  });
}

/** Links da navegação, na ordem de declaração das rotas. */
export const NAV_LINKS = ROUTES.filter((route) => route.label !== undefined);
