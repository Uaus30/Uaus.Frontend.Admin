import type { CustomerGenderCode, ObservedAgeRangeCode } from "@workspace/api-client-react";
import type { SurveyDraftAnswer, SurveyDraftAnswers } from "@workspace/core";

export type {
  SaveSurveyResponsePayload,
  SurveyDto,
  SurveyOptionDto,
  SurveyQuestionDto,
  SurveyResponseDto,
  SurveySummaryDto,
} from "@workspace/api-client-react";

export type DraftAnswer = SurveyDraftAnswer;

/** A entrevista sendo preenchida. */
export interface SurveyDraft {
  answers: SurveyDraftAnswers;
  gender: CustomerGenderCode | null;
  ageRange: ObservedAgeRangeCode | null;
  notes: string;
}

/** O que falta para gravar: as perguntas (por chave) e os campos do perfil. */
export interface DraftGaps {
  questionKeys: string[];
  gender: boolean;
  ageRange: boolean;
}
