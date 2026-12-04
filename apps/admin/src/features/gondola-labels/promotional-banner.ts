import type { ShelfPriceOf } from "@/hooks/use-shelf-price";
import {
  BANNER_MAX_COPIES,
  bannerTitleOf,
  clampBannerCopies,
  type PromotionBannerItem,
} from "@/lib/promotion-banner";
import { buildPromotionBannerSheetHtml } from "@/lib/promotion-banner-sheet";
import {
  stickerNameOf,
  stickerPriceOf,
  type StickerDefaultPrice,
  type StickerDraft,
  type StickerKind,
} from "./sticker-list";

/**
 * A aba Promocional das Etiquetas (pedido do dono, 04/12/2026): o banner
 * amarelo de promoção — o mesmo cartaz da modal "Imprimir Banner" de Promoções,
 * seis por folha A4 — para QUALQUER produto, esteja ele em promoção ou não. A
 * modal de Promoções só lista as promoções cadastradas; aqui a lista é montada
 * produto a produto (ver `sticker-list.ts`).
 */

/**
 * O preço que o banner anuncia quando ninguém o editou: o mesmo que a listagem
 * de produtos e a busca mostram agora — o promocional da relâmpago e do Dia a
 * Dia, o de tabela no combo e no produto sem promoção. O combo fica no de tabela
 * porque o "3 por R$ 20" é preço de KIT: quem quer esse cartaz digita o preço do
 * kit, ou imprime pela tela de Promoções, que escreve a frase.
 */
export function bannerDefaultPrice(shelfPriceOf: ShelfPriceOf): StickerDefaultPrice {
  return (draft) => shelfPriceOf(draft.productGroupId, draft.catalogPrice).price;
}

/** Os banners que saem no papel, na ordem da lista. Sem frase acima do preço: é o preço e só. */
export function promotionalBannerItemsOf(
  list: StickerDraft[],
  defaultPrice: StickerDefaultPrice,
): PromotionBannerItem[] {
  return list.map((draft) => ({
    productName: stickerNameOf(draft),
    lead: "",
    price: stickerPriceOf(draft, defaultPrice),
    copies: clampBannerCopies(draft.copies),
  }));
}

/** O banner como tipo de lista avulsa: preço de agora, 20 cópias, a folha de Promoções. */
export const PROMOTIONAL_BANNER: StickerKind = {
  maxCopies: BANNER_MAX_COPIES,
  defaultPrice: bannerDefaultPrice,
  buildSheetHtml: (list, defaultPrice, title) =>
    buildPromotionBannerSheetHtml(promotionalBannerItemsOf(list, defaultPrice), bannerTitleOf(title)),
  reviewTitle: "Revise os banners",
};
