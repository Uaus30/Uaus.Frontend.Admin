import type { CustomerGenderCode, ObservedAgeRangeCode } from "@workspace/api-client-react";
import { answerOf } from "../lib/survey-rules";
import type { DraftGaps, SurveyDraft, SurveyDto, SurveyQuestionDto } from "../types";
import { SurveyProfileFields } from "./SurveyProfileFields";
import { SurveyQuestionCard } from "./SurveyQuestionCard";

interface SurveyFormFieldsProps {
  survey: SurveyDto;
  draft: SurveyDraft;
  /** As perguntas à vista, na ordem da pesquisa. */
  questions: SurveyQuestionDto[];
  gaps: DraftGaps;
  /** O que falta só fica vermelho depois do toque em "Salvar". */
  showGaps: boolean;
  /** Enquanto grava: nenhum toque muda o que está indo para o servidor. */
  disabled: boolean;
  onToggle: (questionKey: string, optionKey: string) => void;
  onText: (questionKey: string, text: string) => void;
  onGender: (value: CustomerGenderCode | null) => void;
  onAgeRange: (value: ObservedAgeRangeCode | null) => void;
  onNotes: (value: string) => void;
}

/**
 * As perguntas à vista e o perfil anotado: o miolo da entrevista nova e da
 * correção (11/12/2026), que desenham exatamente os mesmos cartões.
 */
export function SurveyFormFields({
  survey,
  draft,
  questions,
  gaps,
  showGaps,
  disabled,
  onToggle,
  onText,
  onGender,
  onAgeRange,
  onNotes,
}: SurveyFormFieldsProps) {
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">
      {questions.map((question, index) => (
        <SurveyQuestionCard
          key={question.key}
          number={index + 1}
          question={question}
          answer={answerOf(draft, question.key)}
          missing={showGaps && gaps.questionKeys.includes(question.key)}
          onToggle={(optionKey) => onToggle(question.key, optionKey)}
          onText={(text) => onText(question.key, text)}
        />
      ))}

      <SurveyProfileFields
        gender={draft.gender}
        ageRange={draft.ageRange}
        notes={draft.notes}
        collectsProfile={survey.collectsObservedProfile}
        missingGender={showGaps && gaps.gender}
        missingAgeRange={showGaps && gaps.ageRange}
        onGender={onGender}
        onAgeRange={onAgeRange}
        onNotes={onNotes}
      />
    </fieldset>
  );
}
