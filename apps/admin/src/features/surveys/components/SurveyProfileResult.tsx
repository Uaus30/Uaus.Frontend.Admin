import type { SurveyResultsDto } from "@workspace/api-client-react";
import { profileBars } from "../lib/survey-results";
import { SurveyBarList } from "./SurveyBarList";
import { SurveyTextList } from "./SurveyTextList";

/**
 * Quem foi entrevistado, anotado de olho (gênero e faixa etária aparentes), e
 * as observações do entrevistador. As faixas ficam na ordem da idade: é uma
 * escala, e ordenar pelo tamanho a embaralharia.
 */
export function SurveyProfileResult({ results }: { results: SurveyResultsDto }) {
  const { genders, ageRanges } = profileBars(results);
  const hasProfile = results.totalResponses > 0 && genders.length > 0;
  const notes = results.notes.map((note) => ({
    responseId: note.responseId,
    text: note.notes,
    answeredAt: note.answeredAt,
  }));

  if (!hasProfile && notes.length === 0) return null;

  return (
    <section
      aria-labelledby="survey-result-profile"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Perfil</p>
        <h2 id="survey-result-profile" className="mt-1 text-base font-semibold leading-snug">
          Quem foi entrevistado
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Anotado de olho pelo entrevistador.</p>
      </div>

      {hasProfile && (
        <>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Gênero aparente</h3>
            <SurveyBarList bars={genders} label="Gênero aparente" />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Faixa etária aparente</h3>
            <SurveyBarList bars={ageRanges} label="Faixa etária aparente" />
          </div>
        </>
      )}

      {notes.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">Observações</h3>
          <SurveyTextList texts={notes} showOption={false} />
        </div>
      )}
    </section>
  );
}
