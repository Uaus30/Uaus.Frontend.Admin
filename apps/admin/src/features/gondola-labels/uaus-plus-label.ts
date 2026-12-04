import {
  clampCopies,
  stickerNameOf,
  stickerPriceOf,
  type StickerDefaultPrice,
  type StickerDraft,
  type StickerKind,
} from "./sticker-list";
import { UAUS_PLUS_NAME_MAX_CHARS, buildUausPlusSheetHtml, type UausPlusLabelItem } from "./uaus-plus-sheet";

/**
 * A aba Uaus+ das Etiquetas (pedido do dono, 04/12/2026): a etiqueta pequena de
 * preço para fixar nos produtos da parede Uaus+ e diferenciá-los dos demais (o
 * desenho está em `uaus-plus-sheet.ts`). Qualquer produto entra — a etiqueta não
 * confere se o produto tem a etiqueta pública "Uaus+" do cadastro —, e o título
 * "Uaus+" pode ser reescrito para a folha.
 */

/** O título do esboço do dono. É o padrão, e o placeholder do campo. */
export const DEFAULT_UAUS_PLUS_TITLE = "Uaus+";

/** O título que sai na faixa: o digitado, ou "Uaus+" com o campo vazio. */
export function uausPlusTitleOf(title: string): string {
  return title.trim() || DEFAULT_UAUS_PLUS_TITLE;
}

/**
 * Teto de cópias de um produto. Maior que o do banner (20) porque a etiqueta vai
 * em CADA peça, e a parede pode ter dezenas do mesmo produto; 99 ainda segura um
 * "300" digitado por engano (seriam nove folhas).
 */
export const UAUS_PLUS_MAX_COPIES = 99;

/**
 * Sem edição, a etiqueta sai com o preço de TABELA, e não com o de agora como o
 * banner. A etiqueta fica colada no produto e não tem validade: com o preço de
 * uma relâmpago, ela continuaria anunciando o desconto depois do fim da
 * promoção, e o cliente tem direito ao menor preço anunciado. Quem quer a
 * etiqueta com o promocional digita o preço.
 */
export const uausPlusDefaultPrice: StickerDefaultPrice = (draft) => draft.catalogPrice;

/**
 * O nome que sai na etiqueta: o digitado, ou o do cadastro. O que passar de
 * {@link UAUS_PLUS_NAME_MAX_CHARS} é cortado com "…" — é o caso do nome do
 * cadastro, porque o campo da tela já limita o digitado. Cortado aqui, e não só
 * pelo CSS, para a tela poder mostrar como ele vai sair.
 */
export function uausPlusNameOf(draft: StickerDraft): string {
  const name = stickerNameOf(draft);
  if (name.length <= UAUS_PLUS_NAME_MAX_CHARS) return name;
  return `${name.slice(0, UAUS_PLUS_NAME_MAX_CHARS - 1).trimEnd()}…`;
}

/** As etiquetas que saem no papel, na ordem da lista. */
export function uausPlusItemsOf(
  list: StickerDraft[],
  defaultPrice: StickerDefaultPrice,
): UausPlusLabelItem[] {
  return list.map((draft) => ({
    name: uausPlusNameOf(draft),
    price: stickerPriceOf(draft, defaultPrice),
    copies: clampCopies(draft.copies, UAUS_PLUS_MAX_COPIES),
  }));
}

/** A Uaus+ como tipo de lista avulsa: preço de tabela, 99 cópias, a folha de 36. */
export const UAUS_PLUS_LABEL: StickerKind = {
  maxCopies: UAUS_PLUS_MAX_COPIES,
  defaultPrice: () => uausPlusDefaultPrice,
  buildSheetHtml: (list, defaultPrice, title) =>
    buildUausPlusSheetHtml(uausPlusItemsOf(list, defaultPrice), uausPlusTitleOf(title)),
  reviewTitle: "Revise as etiquetas",
};
