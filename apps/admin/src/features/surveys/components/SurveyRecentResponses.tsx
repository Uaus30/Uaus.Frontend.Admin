import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, ConfirmDialog } from "@workspace/ui";
import { describeResponse, formatAnsweredAt } from "../lib/survey-rules";
import type { SurveyResponseDto } from "../types";

interface SurveyRecentResponsesProps {
  items: SurveyResponseDto[];
  isLoading: boolean;
  isDeleting: boolean;
  /** Devolve a Promise da exclusão: o diálogo só fecha quando ela resolve. */
  onDelete: (response: SurveyResponseDto) => Promise<unknown>;
}

/**
 * As últimas entrevistas gravadas, embaixo do formulário: a prova de que a
 * resposta entrou, e o lugar de apagar a que foi salva por engano (o toque em
 * "Salvar" antes da hora, a mesma pessoa duas vezes).
 */
export function SurveyRecentResponses({
  items,
  isLoading,
  isDeleting,
  onDelete,
}: SurveyRecentResponsesProps) {
  const [pending, setPending] = useState<SurveyResponseDto | null>(null);

  if (isLoading || items.length === 0) return null;

  return (
    <section aria-label="Últimas respostas" className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Últimas respostas</h2>
      <ul className="mt-2 divide-y divide-border">
        {items.map((response) => {
          const { profile, firstAnswer } = describeResponse(response);
          return (
            <li key={response.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium text-foreground">
                  nº {response.number}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {formatAnsweredAt(response.answeredAt)}
                  </span>
                </p>
                <p className="truncate text-muted-foreground">
                  {[profile, firstAnswer].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 text-muted-foreground"
                aria-label={`Excluir a resposta nº ${response.number}`}
                onClick={() => setPending(response)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title="Excluir esta resposta?"
        itemName={
          pending ? `Resposta nº ${pending.number} · ${formatAnsweredAt(pending.answeredAt)}` : undefined
        }
        description="Ela sai das contas da pesquisa. Use para a salva por engano ou de brincadeira."
        confirmLabel="Excluir"
        destructive
        loading={isDeleting}
        onConfirm={async () => {
          if (!pending) return;
          await onDelete(pending);
          setPending(null);
        }}
      />
    </section>
  );
}
