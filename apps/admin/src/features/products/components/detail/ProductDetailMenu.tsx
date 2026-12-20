import { useState } from "react";
import { ClipboardList, History, MoreVertical, Trash2 } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui";
import { spotlightOptionsFor } from "../../lib/spotlightBannerOptions";
import { SPOTLIGHT_ICON } from "../../lib/spotlightIcons";
import type { SpotlightBannerKind } from "../../types";
import { PromotionDropdownItem } from "../ProductPromotionMenuItem";

type ProductDetailMenuProps = {
  productName: string;
  /** Promoção valendo agora para o produto, ou nulo. */
  activePromotionId: number | null;
  /** Abre a correção de estoque (a contagem da aba Estoque). */
  onStockCount: () => void;
  /** Mostra a aba Histórico. */
  onHistory: () => void;
  /** Cadastra a promoção do produto, ou abre a que já vale. */
  onPromotion: () => void;
  /** Abre o banner de destaque. Ausente, os banners não aparecem. */
  onSpotlight?: (kind: SpotlightBannerKind) => void;
  /** Exclui o produto — só depois da confirmação daqui. */
  onDelete: () => Promise<void>;
};

/**
 * O menu de ações do detalhe do produto (pedido do dono, 20/12/2026): o mesmo
 * dos três pontos da listagem — Corrigir estoque, Histórico, promoção, banners e
 * Excluir —, para não obrigar a voltar à lista só para agir sobre o produto que
 * já está aberto.
 *
 * "Editar" não existe aqui, porque já é onde a pessoa está. Corrigir estoque e
 * Histórico levam às abas de mesmo nome (que são o que a listagem abre em modal).
 * O banner de reposição só aparece pela listagem, que sabe da compra recente.
 */
export function ProductDetailMenu({
  productName,
  activePromotionId,
  onStockCount,
  onHistory,
  onPromotion,
  onSpotlight,
  onDelete,
}: ProductDetailMenuProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Ações do produto"
            className="h-9 w-9 shrink-0 border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 border-border/50 bg-card">
          <DropdownMenuItem onClick={onStockCount} className="cursor-pointer gap-2">
            <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
            Corrigir estoque
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onHistory} className="cursor-pointer gap-2">
            <History className="h-3.5 w-3.5 text-muted-foreground" />
            Histórico
          </DropdownMenuItem>
          <PromotionDropdownItem activePromotionId={activePromotionId} onSelect={onPromotion} />
          {onSpotlight && (
            <>
              <DropdownMenuSeparator />
              {spotlightOptionsFor({ hasPromotion: activePromotionId !== null }).map((option) => {
                const Icon = SPOTLIGHT_ICON[option.kind];
                return (
                  <DropdownMenuItem
                    key={option.kind}
                    onClick={() => onSpotlight(option.kind)}
                    className="cursor-pointer gap-2"
                  >
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {option.label}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            onClick={() => setConfirmingDelete(true)}
            className="cursor-pointer gap-2 text-destructive focus:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Excluir produto?"
        itemName={productName}
        description="O produto e todas as variações dele saem do cadastro. Esta ação é permanente e não poderá ser desfeita."
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        destructive
        onConfirm={onDelete}
      />
    </>
  );
}
