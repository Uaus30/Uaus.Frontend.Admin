import { BadgePercent } from "lucide-react";
import { ContextMenuItem, DropdownMenuItem } from "@workspace/ui";
import { promotionMenuLabel } from "../lib/promotionMenuLabel";

type ProductPromotionMenuItemProps = {
  /** Promoção valendo agora para o produto, ou nulo. */
  activePromotionId: number | null | undefined;
  onSelect: () => void;
};

/** O item no menu dos três pontos (listagem e detalhe). */
export function PromotionDropdownItem({ activePromotionId, onSelect }: ProductPromotionMenuItemProps) {
  return (
    <DropdownMenuItem onClick={onSelect} className="cursor-pointer gap-2">
      <BadgePercent className="h-3.5 w-3.5 text-muted-foreground" />
      {promotionMenuLabel(activePromotionId)}
    </DropdownMenuItem>
  );
}

/** O item no menu do botão direito da linha. */
export function PromotionContextItem({ activePromotionId, onSelect }: ProductPromotionMenuItemProps) {
  return (
    <ContextMenuItem onClick={onSelect} className="cursor-pointer gap-2">
      <BadgePercent className="h-3.5 w-3.5 text-muted-foreground" />
      {promotionMenuLabel(activePromotionId)}
    </ContextMenuItem>
  );
}
