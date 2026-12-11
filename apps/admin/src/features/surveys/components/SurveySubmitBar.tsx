import { Loader2, Save } from "lucide-react";
import { Button } from "@workspace/ui";

interface SurveySubmitBarProps {
  /** Os contadores do formulário; a correção (11/12/2026) não os mostra. */
  todayResponses?: number;
  totalResponses?: number;
  /** Quantos itens faltam; só aparece depois de um toque em "Salvar" que barrou. */
  gapCount: number;
  showGaps: boolean;
  isSaving: boolean;
  onSubmit: () => void;
  /** O texto do botão: "Salvar resposta" na entrevista nova, "Salvar correção" na correção. */
  submitLabel?: string;
}

/**
 * A barra presa ao pé da tela, com o botão de salvar sempre ao alcance do
 * polegar, venha a pessoa por qual pergunta vier. O `-bottom-3`/`-mb-3` (e os
 * equivalentes do `sm` e do `md`) igualam o respiro do `<main>` que rola: com
 * `bottom-0` a barra grudaria acima do pé, com o formulário passando por baixo
 * (convenções de interface, "O admin no celular").
 */
export function SurveySubmitBar({
  todayResponses,
  totalResponses,
  gapCount,
  showGaps,
  isSaving,
  onSubmit,
  submitLabel = "Salvar resposta",
}: SurveySubmitBarProps) {
  return (
    <div className="sticky -bottom-3 z-20 -mx-3 -mb-3 border-t border-border/60 bg-background/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:-bottom-6 sm:-mb-6 sm:mx-0 sm:px-0 md:-bottom-8 md:-mb-8">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 text-sm leading-tight">
          {todayResponses !== undefined && totalResponses !== undefined && (
            <>
              <p className="font-semibold text-foreground">Hoje: {todayResponses}</p>
              <p className="text-muted-foreground">Total: {totalResponses}</p>
            </>
          )}
        </div>
        {showGaps && gapCount > 0 && (
          <p className="text-sm font-semibold text-destructive" role="status">
            {gapCount === 1 ? "Falta 1" : `Faltam ${gapCount}`}
          </p>
        )}
        <Button
          type="button"
          size="lg"
          className="h-12 min-w-40 text-base"
          disabled={isSaving}
          onClick={onSubmit}
        >
          {isSaving ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          ) : (
            <Save className="h-5 w-5" aria-hidden />
          )}
          {isSaving ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </div>
  );
}
