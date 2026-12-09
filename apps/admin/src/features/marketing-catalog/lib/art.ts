import { CATALOG_THEME } from "@workspace/api-client-react";
import feedHeaderUausPlusUrl from "../assets/feed-header-uaus-mais.jpg";
import feedHeaderUrl from "../assets/feed-header.jpg";
import pageHeaderUausPlusUrl from "../assets/page-header-uaus-mais.jpg";
import pageHeaderUrl from "../assets/page-header.jpg";
import footerArtUrl from "../assets/story-footer.jpg";
import storyHeaderUausPlusUrl from "../assets/story-header-uaus-mais.jpg";
import storyHeaderUrl from "../assets/story-header.jpg";
import type { PieceKind } from "../template/geometry";

/**
 * As artes da marca (ver `Artes/catalogo/gerador`). O cabeçalho muda com o
 * formato; o rodapé é o mesmo em todas as peças — também no banner de destaque,
 * que usa as do banner do mesmo tamanho.
 */
export const HEADER_ART: Record<PieceKind, string> = {
  story: storyHeaderUrl,
  feed: feedHeaderUrl,
  page: pageHeaderUrl,
};

export const FOOTER_ART = footerArtUrl;

/**
 * Qual cabeçalho a peça leva. O padrão é o "Uaus! Máximo 30"; o tema Uaus+
 * (09/12/2026) tem o dele, com o ícone da sacola e "Uaus+" (rascunho do dono):
 * os produtos dali passam dos R$ 30, e o "Máximo 30" no topo da peça mentiria
 * para o cliente.
 */
export type HeaderArtVariant = "standard" | "uausPlus";

const UAUS_PLUS_HEADER_ART: Record<PieceKind, string> = {
  story: storyHeaderUausPlusUrl,
  feed: feedHeaderUausPlusUrl,
  page: pageHeaderUausPlusUrl,
};

/** A arte do cabeçalho de uma peça, pelo formato e pela variante. */
export function headerArtFor(kind: PieceKind, variant: HeaderArtVariant = "standard"): string {
  return variant === "uausPlus" ? UAUS_PLUS_HEADER_ART[kind] : HEADER_ART[kind];
}

/**
 * O cabeçalho que o tema pede. Só o Uaus+ foge do padrão: o Personalizado e o
 * Destaque, escolhidos à mão, seguem com o "Máximo 30" mesmo quando a pessoa
 * põe nele um produto da Uaus+.
 */
export function headerVariantForTheme(theme: number): HeaderArtVariant {
  return theme === CATALOG_THEME.UausPlus ? "uausPlus" : "standard";
}
