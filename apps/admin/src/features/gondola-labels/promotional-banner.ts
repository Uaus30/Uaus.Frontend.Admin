import type { ProductPdvSearchDto } from "@workspace/api-client-react";
import type { ShelfPriceOf } from "@/hooks/use-shelf-price";
import { BANNER_MAX_COPIES, clampBannerCopies, type PromotionBannerItem } from "@/lib/promotion-banner";
import { formatPriceInput, parsePriceInput } from "./types";

/**
 * A aba Promocional das Etiquetas (pedido do dono, 04/12/2026): o banner
 * amarelo de promoção — o mesmo cartaz da modal "Imprimir Banner" de Promoções,
 * seis por folha A4 — para QUALQUER produto, esteja ele em promoção ou não. A
 * modal de Promoções só lista as promoções cadastradas; aqui a lista é montada
 * produto a produto, como a das etiquetas comuns.
 *
 * Como o banner de Promoções, **nada vai ao servidor** (decisão do dono de
 * 16/10/2026: o banner é descartável, e a aba aberta com a folha é a
 * reimpressão). A lista vive na tela enquanto ela estiver aberta.
 */

/** Um produto na lista de banners, como a pessoa o deixou. */
export interface PromotionalBannerDraft {
  productId: number;
  /** Grupo do produto — a promoção, quando há, é dele. */
  productGroupId: number | null;
  /** Nome do cadastro: o placeholder do campo e o que sai com o campo vazio. */
  catalogName: string;
  /** Preço de tabela quando o produto entrou na lista. */
  catalogPrice: number;
  /** Nome digitado SÓ para o papel. Vazio = o do cadastro. */
  name: string;
  /**
   * Preço digitado. `null` = ninguém mexeu, e o banner sai com o preço de AGORA
   * (`bannerDefaultPrice`): a promoção que começar ou acabar com a lista aberta
   * entra ou sai sozinha, como na etiqueta comum.
   */
  priceInput: string | null;
  /** Cópias como digitadas; 0 é o campo limpo, que vira 1 no papel. */
  copies: number;
}

/** O que a pessoa edita numa linha da lista. */
export type PromotionalBannerPatch = Partial<Pick<PromotionalBannerDraft, "name" | "priceInput" | "copies">>;

/**
 * O preço que o banner anuncia quando ninguém o editou: o mesmo que a listagem
 * de produtos e a busca mostram agora — o promocional da relâmpago e do Dia a
 * Dia, o de tabela no combo e no produto sem promoção. O combo fica no de tabela
 * porque o "3 por R$ 20" é preço de KIT: quem quer esse cartaz digita o preço do
 * kit, ou imprime pela tela de Promoções, que escreve a frase.
 */
export function bannerDefaultPrice(draft: PromotionalBannerDraft, shelfPriceOf: ShelfPriceOf): number {
  return shelfPriceOf(draft.productGroupId, draft.catalogPrice).price;
}

/** O texto do campo de preço: o digitado, ou o preço de agora já formatado ("9,90"). */
export function bannerPriceInputOf(draft: PromotionalBannerDraft, shelfPriceOf: ShelfPriceOf): string {
  return draft.priceInput ?? formatPriceInput(bannerDefaultPrice(draft, shelfPriceOf));
}

/** O preço que vai para o papel. Campo vazio ou bobagem dá 0, que a impressão recusa. */
export function bannerPriceOfDraft(draft: PromotionalBannerDraft, shelfPriceOf: ShelfPriceOf): number {
  return draft.priceInput === null
    ? bannerDefaultPrice(draft, shelfPriceOf)
    : parsePriceInput(draft.priceInput);
}

/** O nome que vai para o papel: o digitado, ou o do cadastro com o campo vazio. */
export function bannerNameOfDraft(draft: PromotionalBannerDraft): string {
  return draft.name.trim() || draft.catalogName;
}

/**
 * Põe o produto na lista. Se ele já estiver lá, soma uma cópia em vez de
 * repetir a linha — é o que a câmera produz lendo a mesma etiqueta duas vezes —,
 * até o teto de cópias.
 */
export function addBannerProduct(
  list: PromotionalBannerDraft[],
  product: ProductPdvSearchDto,
): PromotionalBannerDraft[] {
  const index = list.findIndex((draft) => draft.productId === product.id);
  if (index >= 0) {
    return list.map((draft, i) =>
      i === index
        ? { ...draft, copies: Math.min(BANNER_MAX_COPIES, clampBannerCopies(draft.copies) + 1) }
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

/** O primeiro banner que não pode ir ao papel: preço vazio, zero ou bobagem. */
export function firstUnpricedBanner(
  list: PromotionalBannerDraft[],
  shelfPriceOf: ShelfPriceOf,
): PromotionalBannerDraft | undefined {
  return list.find((draft) => !(bannerPriceOfDraft(draft, shelfPriceOf) > 0));
}

/** Os banners que saem no papel, na ordem da lista. Sem frase acima do preço: é o preço e só. */
export function promotionalBannerItemsOf(
  list: PromotionalBannerDraft[],
  shelfPriceOf: ShelfPriceOf,
): PromotionBannerItem[] {
  return list.map((draft) => ({
    productName: bannerNameOfDraft(draft),
    lead: "",
    price: bannerPriceOfDraft(draft, shelfPriceOf),
    copies: clampBannerCopies(draft.copies),
  }));
}

/** Quantos banners saem no papel, somadas as cópias como a impressão as conta. */
export function promotionalBannerCount(list: PromotionalBannerDraft[]): number {
  return list.reduce((total, draft) => total + clampBannerCopies(draft.copies), 0);
}
