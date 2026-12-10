import type { CustomerGenderCode, ObservedAgeRangeCode } from "@workspace/api-client-react";

export type {
  SaveSurveyResponsePayload,
  SurveyDto,
  SurveyOptionDto,
  SurveyQuestionDto,
  SurveyResponseDto,
  SurveySummaryDto,
} from "@workspace/api-client-react";

/** O que está marcado numa pergunta. */
export interface DraftAnswer {
  /** As opções marcadas, na ordem do toque. */
  optionKeys: string[];
  /** O texto da pergunta aberta, ou o complemento da opção "Outro". */
  text: string;
}

/** A entrevista sendo preenchida. */
export interface SurveyDraft {
  /** Por chave de pergunta. Pergunta nunca tocada não tem entrada. */
  answers: Record<string, DraftAnswer>;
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
