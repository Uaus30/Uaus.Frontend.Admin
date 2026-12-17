import { ArrowLeft, ArrowRight, Loader2, Send } from "lucide-react";
import type { SurveyWizard } from "../hooks/useSurveyWizard";

type SurveyActionsProps = Pick<
  SurveyWizard,
  "question" | "isAnswered" | "isFirst" | "isLast" | "isSaving" | "saveError" | "advance" | "back"
>;

/**
 * O pé da tela: Voltar e o botão de seguir. Na pergunta obrigatória sem resposta
 * ele não aparece — o toque na opção já leva adiante, e um botão apagado ali só
 * faria a pessoa procurar o que falta.
 */
export function SurveyActions({
  question,
  isAnswered,
  isFirst,
  isLast,
  isSaving,
  saveError,
  advance,
  back,
}: SurveyActionsProps) {
  const canAdvance = isAnswered || !question.required;
  const label = isSaving ? "Enviando..." : isLast ? "Enviar" : isAnswered ? "Continuar" : "Pular";
  const Icon = isSaving ? Loader2 : isLast ? Send : ArrowRight;

  return (
    <div className="sticky bottom-0 mt-auto bg-background pt-6 pb-4">
      {saveError && (
        <p role="alert" className="mb-3 rounded-2xl bg-red-50 p-3 text-sm font-medium text-red-700">
          {saveError}
        </p>
      )}
      <div className="flex min-h-14 items-center justify-between gap-3">
        {isFirst ? (
          <span />
        ) : (
          <button
            type="button"
            onClick={back}
            disabled={isSaving}
            className="flex min-h-14 items-center gap-2 rounded-2xl px-3 font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none disabled:opacity-50"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
            Voltar
          </button>
        )}
        {canAdvance && (
          <button
            type="button"
            onClick={advance}
            disabled={isSaving}
            className={
              isAnswered || isLast
                ? "flex min-h-14 items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-white shadow-lg shadow-primary/25 transition-colors hover:bg-primary-strong focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none disabled:opacity-70"
                : "flex min-h-14 items-center gap-2 rounded-2xl border-2 border-border bg-white px-7 text-lg font-bold text-foreground transition-colors hover:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            }
          >
            {label}
            <Icon className={isSaving ? "h-5 w-5 animate-spin" : "h-5 w-5"} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
