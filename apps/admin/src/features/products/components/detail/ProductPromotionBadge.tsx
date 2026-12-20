import { Layers, Tag, Zap } from "lucide-react";
import { PROMOTION_KIND_LABEL, formatCurrency, shelfPrice } from "@workspace/core";
import { PromotionSeal } from "@/components/shelf-price";
import { useProductGroupPromotion } from "../../hooks/useProductGroupPromotion";

type ProductPromotionBadgeProps = {
  /** Grupo do produto aberto. Nulo no cadastro novo — aí não há promoção. */
  productGroupId: number | null | undefined;
  /**
   * Preço de tabela do produto SIMPLES, para mostrar o preço promocional. Nulo no
   * grupo com variações: cada uma tem o seu, e a etiqueta só avisa da promoção.
   */
  price: number | null;
};

/**
 * A etiqueta "em promoção" do cabeçalho do detalhe do produto (20/12/2026), com o
 * preço promocional quando ele existe — "De R$ 12,90 por R$ 9,90".
 *
 * O aviso detalhado (vigência, limite por cliente) continua na aba Dados
 * (`ProductPromotionNotice`); esta etiqueta é o que se vê sem rolar nem trocar de
 * aba, ao lado do ID. Mesma resolução do aviso, da listagem e do balcão.
 */
export function ProductPromotionBadge({ productGroupId, price }: ProductPromotionBadgeProps) {
  const promotion = useProductGroupPromotion(productGroupId);
  if (!promotion) return null;

  const Icon = promotion.kind === "flash" ? Zap : promotion.kind === "combo" ? Layers : Tag;
  const shelf = price != null ? shelfPrice(price, promotion) : null;

  return (
    <span
      className="inline-flex flex-wrap items-center gap-x-2 gap-y-1"
      data-testid="product-promotion-badge"
    >
      <PromotionSeal icon={Icon} label={`Em promoção · ${PROMOTION_KIND_LABEL[promotion.kind]}`} />
      {shelf?.kind === "unit" && (
        <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
          {shelf.price < shelf.referencePrice && (
            <span className="mr-1.5 font-normal text-muted-foreground line-through">
              {formatCurrency(shelf.referencePrice)}
            </span>
          )}
          {formatCurrency(shelf.price)}
        </span>
      )}
      {shelf?.kind === "combo" && (
        <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{shelf.offer}</span>
      )}
    </span>
  );
}
