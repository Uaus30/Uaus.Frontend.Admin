/**
 * O texto do item de promoção do menu de ações do produto (20/12/2026): com uma
 * promoção valendo agora ele abre a edição dela; sem, abre um cadastro novo já com
 * o produto escolhido.
 */
export function promotionMenuLabel(activePromotionId: number | null | undefined): string {
  return activePromotionId ? "Editar promoção" : "Cadastrar promoção";
}
