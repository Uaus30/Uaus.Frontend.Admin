import { resolveShelfPromotion, type PromotionRule } from "@workspace/core";
import { useShelfPrice } from "@/hooks/use-shelf-price";

/**
 * A promoção que vale AGORA para o produto (grupo), ou `null`.
 *
 * É a mesma resolução da listagem, do aviso do detalhe e do balcão
 * (`resolveShelfPromotion` sobre `useShelfPrice`): relâmpago antes de combo, e
 * combo antes de Dia a Dia. Promoção agendada ou já encerrada não conta — é
 * por isso que o menu "Cadastrar promoção" ainda aparece para elas.
 *
 * @param productGroupId Grupo do produto. Nulo no cadastro novo, que não tem promoção.
 */
export function useProductGroupPromotion(productGroupId: number | null | undefined): PromotionRule | null {
  const { rules, now } = useShelfPrice();
  return resolveShelfPromotion(rules, productGroupId, now);
}
