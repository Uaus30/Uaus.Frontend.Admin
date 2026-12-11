import { Pencil } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@workspace/ui";
import { describeResponse, formatAnsweredAt } from "../lib/survey-rules";
import type { SurveyResponseDto } from "../types";

interface SurveyLastResponseCardProps {
  response: SurveyResponseDto | null;
  /** Caminho da correção desta entrevista; `null` esconde o botão (pesquisa encerrada). */
  editHref: string | null;
}

/**
 * A última entrevista gravada, com o "Editar" à mão: o engano se percebe logo
 * depois de salvar (marcou "Às vezes" e a pessoa disse "quase todo dia"), e a
 * correção não pode exigir procurar a entrevista numa lista.
 */
export function SurveyLastResponseCard({ response, editHref }: SurveyLastResponseCardProps) {
  if (!response) return null;

  const { profile, firstAnswer } = describeResponse(response);

  return (
    <section
      aria-label="Última entrevista"
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Última entrevista</p>
        <p className="mt-1 font-medium text-foreground">
          nº {response.number}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {formatAnsweredAt(response.answeredAt)}
          </span>
        </p>
        <p className="truncate text-muted-foreground">{[profile, firstAnswer].filter(Boolean).join(" · ")}</p>
      </div>
      {editHref && (
        <Button asChild variant="outline" className="h-11 shrink-0">
          <Link href={editHref} aria-label={`Editar a resposta nº ${response.number}`}>
            <Pencil className="h-4 w-4" aria-hidden />
            Editar
          </Link>
        </Button>
      )}
    </section>
  );
}
