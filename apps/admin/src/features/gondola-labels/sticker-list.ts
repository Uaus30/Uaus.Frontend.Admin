import type { ProductPdvSearchDto } from "@workspace/api-client-react";
import type { ShelfPriceOf } from "@/hooks/use-shelf-price";
import { formatPriceInput, parsePriceInput } from "./types";

/**
 * As listas avulsas das Etiquetas (04/12/2026): o banner da aba Promocional e a
 * etiqueta pequena da aba Uaus+. As duas são montadas produto a produto, como a
 * lista da Comum, mas não têm lote nem rascunho no servidor. A lista vive na
 * tela enquanto ela estiver aberta; a folha abre numa aba nova, e reimprimir é
 * imprimir aquela aba de novo (a decisão do banner de 16/10/2026, que vale para
 * as duas).
 *
 * Os dois tipos diferem em quatro coisas, que o {@link StickerKind} reúne: o
 * preço que sai sem edição, o teto de cópias, a folha e o aviso de preço.
 */

/** Um produto na lista, como a pessoa o deixou. */
export interface StickerDraft {
  productId: number;
  /** Grupo do produto — a promoção, quando há, é dele. */
  productGroupId: number | null;
  /** Nome do cadastro: o placeholder do campo e o que sai com o campo vazio. */
  catalogName: string;
  /** Preço de tabela quando o produto entrou na lista. */
  catalogPrice: number;
  /** Nome digitado SÓ para o papel (o banner). Vazio = o do cadastro. */
  name: string;
  /**
   * Preço digitado. `null` = ninguém mexeu, e sai o preço sem edição do tipo
   * ({@link StickerKind.defaultPrice}), lido na hora: no banner, a promoção que
   * começar ou acabar com a lista aberta entra ou sai sozinha.
   */
  priceInput: string | null;
  /** Cópias como digitadas; 0 é o campo limpo, que vira 1 no papel. */
  copies: number;
}

/** O que a pessoa edita numa linha da lista. */
export type StickerPatch = Partial<Pick<StickerDraft, "name" | "priceInput" | "copies">>;

/** O preço que sai no papel quando ninguém editou o campo. */
export type StickerDefaultPrice = (draft: StickerDraft) => number;

/** O que muda de um tipo de lista avulsa para o outro. */
export interface StickerKind {
  /** Teto de cópias de um produto: protege a folha de um "300" digitado por engano. */
  maxCopies: number;
  /** A regra do preço sem edição, a partir do preço de agora (com a promoção). */
  defaultPrice: (shelfPriceOf: ShelfPriceOf) => StickerDefaultPrice;
  /** A folha A4 inteira, pronta para a aba nova. `title` vem como digitado. */
  buildSheetHtml: (list: StickerDraft[], defaultPrice: StickerDefaultPrice, title: string) => string;
  /** O título do aviso de preço inválido ("Revise os banners"). */
  reviewTitle: string;
}

/** Cópias dentro do intervalo: campo vazio, zero ou bobagem vira 1; acima do teto, o teto. */
export function clampCopies(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 1) return 1;
  return Math.min(max, Math.floor(value));
}

/** O texto do campo de preço: o digitado, ou o preço sem edição já formatado ("9,90"). */
export function stickerPriceInputOf(draft: StickerDraft, defaultPrice: StickerDefaultPrice): string {
  return draft.priceInput ?? formatPriceInput(defaultPrice(draft));
}

/** O preço que vai para o papel. Campo vazio ou bobagem dá 0, que a impressão recusa. */
export function stickerPriceOf(draft: StickerDraft, defaultPrice: StickerDefaultPrice): number {
  return draft.priceInput === null ? defaultPrice(draft) : parsePriceInput(draft.priceInput);
}

/** O nome que vai para o papel: o digitado, ou o do cadastro com o campo vazio. */
export function stickerNameOf(draft: StickerDraft): string {
  return draft.name.trim() || draft.catalogName;
}

/**
 * Põe o produto na lista. Se ele já estiver lá, soma uma cópia em vez de
 * repetir a linha — é o que a câmera produz lendo a mesma etiqueta duas vezes —,
 * até o teto de cópias.
 */
export function addSticker(
  list: StickerDraft[],
  product: ProductPdvSearchDto,
  maxCopies: number,
): StickerDraft[] {
  const index = list.findIndex((draft) => draft.productId === product.id);
  if (index >= 0) {
    return list.map((draft, i) =>
      i === index
        ? { ...draft, copies: Math.min(maxCopies, clampCopies(draft.copies, maxCopies) + 1) }
        : draft,
    );
  }

  return [
    ...list,
    {
      productId: product.id,
      productGroupId: product.productGroupId ?? null,
      catalogName: product.name,
      catalogPrice: product.price,
      name: "",
      priceInput: null,
      copies: 1,
    },
  ];
}

/** O primeiro item que não pode ir ao papel: preço vazio, zero ou bobagem. */
export function firstUnpricedSticker(
  list: StickerDraft[],
  defaultPrice: StickerDefaultPrice,
): StickerDraft | undefined {
  return list.find((draft) => !(stickerPriceOf(draft, defaultPrice) > 0));
}

/** Quantas peças saem no papel, somadas as cópias como a impressão as conta. */
export function stickerCount(list: StickerDraft[], maxCopies: number): number {
  return list.reduce((total, draft) => total + clampCopies(draft.copies, maxCopies), 0);
}
