import { Sparkles } from "lucide-react";
import { Button } from "@workspace/ui";
import {
  DEFAULT_TARGET_MARGIN_PERCENT,
  formatCurrency,
  formatPercentage,
  marginBand,
  marginPercent,
  markupPercent,
  suggestedPrice,
  suggestedSalePrice,
} from "@workspace/core";
import { marginToneClass } from "@/lib/margin-tone";

type PricingPreviewProps = {
  /** Custo unitário digitado na entrada. */
  unitCost: number;
  /** Preço de venda digitado (o que vai valer no cadastro). */
  price: number;
  /** Aplica o preço sugerido no campo de preço. */
  onApplySuggested: (price: number) => void;
  /**
   * Só leitura: a margem continua visível, o botão de aplicar não.
   *
   * É o caso da compra já lançada, que abre bloqueada — um botão que responde
   * ao clique mudando um campo que não vai ser salvo é pior que botão nenhum.
   */
  readOnly?: boolean;
};

/**
 * Margem, markup e preço sugerido da entrada, calculados enquanto o operador
 * digita o custo.
 *
 * Existe porque o preço lançado na entrada PASSA A VALER no cadastro do
 * produto, e até aqui a modal não dizia nada sobre a conta: quem recebia
 * mercadoria a custo novo tinha que calcular de cabeça se o preço antigo ainda
 * dava lucro. A sugestão segue a regra da loja (`DEFAULT_TARGET_MARGIN_PERCENT`
 * de margem, em múltiplos de 10 centavos) e é um clique para aplicar — sugerir
 * não é impor.
 *
 * Sem custo o bloco some: brinde e bonificação entram a custo zero, e mostrar
 * "margem 100%" para eles seria informação enganosa.
 */
export function PricingPreview({ unitCost, price, onApplySuggested, readOnly }: PricingPreviewProps) {
  // Duas sugestões quando a margem alvo passa de R$ 30 (29/11/2026, fim do teto):
  // a da linha Máximo 30, que para em R$ 30, e a cheia, para a Uaus+. Custo acima
  // de ~R$ 18 pede mais de R$ 30 para 40% de margem; a tela não escolhe sozinha
  // um preço acima de R$ 30 — quem escolhe é quem clica.
  const suggested = suggestedSalePrice(unitCost);
  if (suggested === null) return null;
  const full = suggestedPrice(unitCost) ?? suggested;
  const capped = suggested < full;

  const margin = marginPercent(unitCost, price);
  const markup = markupPercent(unitCost, price);
  const applied = (valor: number) => price > 0 && Math.abs(price - valor) < 0.005;

  return (
    <div
      data-testid="pricing-preview"
      className="flex flex-col gap-2 rounded-xl border border-border/40 bg-muted/20 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-muted-foreground">
          Margem prevista:{" "}
          <span className={`font-semibold ${marginToneClass(marginBand(margin))}`}>
            {margin === null ? "—" : formatPercentage(margin)}
          </span>
        </span>
        <span className="text-muted-foreground">
          Markup:{" "}
          <span className="font-semibold text-foreground">
            {markup === null ? "—" : formatPercentage(markup)}
          </span>
        </span>
      </div>

      <div className="flex flex-col gap-1.5 sm:items-end">
        <SuggestionLine
          label={capped ? "Sugerido (Máximo 30)" : `Sugerido (${DEFAULT_TARGET_MARGIN_PERCENT}% de margem)`}
          value={suggested}
          applied={applied(suggested)}
          readOnly={readOnly}
          onApply={onApplySuggested}
        />
        {capped && (
          <SuggestionLine
            label={`Uaus+ (${DEFAULT_TARGET_MARGIN_PERCENT}% de margem)`}
            value={full}
            applied={applied(full)}
            readOnly={readOnly}
            onApply={onApplySuggested}
          />
        )}
      </div>
    </div>
  );
}

/** Uma sugestão e o botão que a aplica. */
function SuggestionLine({
  label,
  value,
  applied,
  readOnly,
  onApply,
}: {
  label: string;
  value: number;
  applied: boolean;
  readOnly?: boolean;
  onApply: (price: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">
        {label}: <span className="font-semibold text-foreground">{formatCurrency(value)}</span>
      </span>
      {/* `type="button"`: a modal é um <form>, e um botão sem tipo enviaria a
          entrada ao aplicar o preço. */}
      {!readOnly && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-xs"
          disabled={applied}
          aria-label={applied ? `Aplicado: ${label}` : `Usar ${label}`}
          onClick={() => onApply(value)}
        >
          <Sparkles className="h-3 w-3" />
          {applied ? "Aplicado" : "Usar"}
        </Button>
      )}
    </div>
  );
}
