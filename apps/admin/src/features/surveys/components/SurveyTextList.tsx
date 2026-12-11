import { useState } from "react";
import { Button } from "@workspace/ui";
import { formatAnsweredAt } from "../lib/survey-rules";
import type { SurveyTextResultDto } from "@workspace/api-client-react";

/** Quantos textos aparecem antes do "Ver todos": o bastante para sentir o tom sem empurrar o resto da tela. */
export const VISIBLE_TEXTS = 5;

interface SurveyTextListProps {
  texts: SurveyTextResultDto[];
  /** Mostra de qual opção o texto veio ("Outro motivo"); a pergunta aberta não precisa. */
  showOption: boolean;
}

/**
 * O que as pessoas disseram com as próprias palavras — o "qual?" do "Outro" e a
 * pergunta aberta —, da entrevista mais recente para a mais antiga. É onde mora
 * a resposta que a lista de opções não previu.
 */
export function SurveyTextList({ texts, showOption }: SurveyTextListProps) {
  const [expanded, setExpanded] = useState(false);
  if (texts.length === 0) return null;

  const visible = expanded ? texts : texts.slice(0, VISIBLE_TEXTS);

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {visible.map((item) => (
          <li key={`${item.responseId}-${item.optionLabel ?? ""}`} className="px-3 py-2 text-sm">
            <p className="text-foreground">“{item.text}”</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[showOption ? item.optionLabel : null, formatAnsweredAt(item.answeredAt)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </li>
        ))}
      </ul>
      {texts.length > VISIBLE_TEXTS && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start text-muted-foreground"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Mostrar menos" : `Ver todos (${texts.length})`}
        </Button>
      )}
    </div>
  );
}
