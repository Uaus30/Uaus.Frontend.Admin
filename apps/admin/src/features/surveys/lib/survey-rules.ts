import {
  CUSTOMER_GENDER,
  CUSTOMER_GENDER_LABEL,
  OBSERVED_AGE_RANGE,
  OBSERVED_AGE_RANGE_LABEL,
  SURVEY_QUESTION_TYPE,
  enumCode,
  type CustomerGenderCode,
  type ObservedAgeRangeCode,
  type SaveSurveyResponsePayload,
  type SurveyDto,
  type SurveyQuestionDto,
  type SurveyQuestionTypeCode,
  type SurveyResponseContentPayload,
  type SurveyResponseDto,
} from "@workspace/api-client-react";
import {
  buildSurveyAnswers,
  isSurveyQuestionAnswered,
  surveyAnswerOf,
  surveyDraftFromRows,
  visibleSurveyQuestions,
} from "@workspace/core";
import type { DraftAnswer, DraftGaps, SurveyDraft } from "../types";

/**
 * Regras do formulário da entrevista no admin: o perfil anotado de olho, o que
 * falta e o corpo do envio. Quais perguntas aparecem e o que conta como resposta
 * é regra do `@workspace/core` (`survey.ts`), a mesma do formulário do site.
 */

export {
  isSurveyQuestionAnswered as isAnswered,
  selectedSurveyTextOption as selectedTextOption,
  toggleSurveyOption as toggleOption,
} from "@workspace/core";

/** Âncora do bloco do perfil, para a tela rolar até ele quando é o que falta. */
export const PROFILE_ANCHOR = "survey-profile";

/** Âncora de uma pergunta na tela. */
export function questionAnchor(questionKey: string): string {
  return `survey-question-${questionKey}`;
}

/** Formulário em branco. */
export function emptyDraft(): SurveyDraft {
  return { answers: {}, gender: null, ageRange: null, notes: "" };
}

/** O tipo da pergunta, aceitando o nome que a API manda ou o código. */
export function questionType(question: SurveyQuestionDto): SurveyQuestionTypeCode {
  return enumCode(question.type, SURVEY_QUESTION_TYPE) as SurveyQuestionTypeCode;
}

/** O que está marcado na pergunta; vazio quando nunca foi tocada. */
export function answerOf(draft: SurveyDraft, questionKey: string): DraftAnswer {
  return surveyAnswerOf(draft.answers, questionKey);
}

/** As perguntas à vista, na ordem da pesquisa. */
export function visibleQuestions(survey: SurveyDto, draft: SurveyDraft): SurveyQuestionDto[] {
  return visibleSurveyQuestions(survey.questions, draft.answers);
}

/** Os recados das opções marcadas (ex.: "Explique: Rua Paranaguá, 663..."). */
export function selectedHints(question: SurveyQuestionDto, answer: DraftAnswer): string[] {
  return question.options
    .filter((option) => option.hint && answer.optionKeys.includes(option.key))
    .map((option) => option.hint as string);
}

/** O que falta: perguntas obrigatórias à vista sem resposta, e o perfil quando a pesquisa anota. */
export function draftGaps(survey: SurveyDto, draft: SurveyDraft): DraftGaps {
  const questionKeys = visibleQuestions(survey, draft)
    .filter(
      (question) => question.required && !isSurveyQuestionAnswered(question, answerOf(draft, question.key)),
    )
    .map((question) => question.key);

  return {
    questionKeys,
    gender: survey.collectsObservedProfile && draft.gender == null,
    ageRange: survey.collectsObservedProfile && draft.ageRange == null,
  };
}

/** Quantos itens faltam, para o "Faltam 2" da barra. */
export function gapCount(gaps: DraftGaps): number {
  return gaps.questionKeys.length + (gaps.gender ? 1 : 0) + (gaps.ageRange ? 1 : 0);
}

/** O conteúdo da entrevista, igual na gravação e na correção: o perfil, as observações e as respostas. */
export function buildContent(survey: SurveyDto, draft: SurveyDraft): SurveyResponseContentPayload {
  const notes = draft.notes.trim();
  const profile = survey.collectsObservedProfile;

  return {
    observedGender: profile ? (draft.gender ?? CUSTOMER_GENDER.NotInformed) : CUSTOMER_GENDER.NotInformed,
    observedAgeRange: profile
      ? (draft.ageRange ?? OBSERVED_AGE_RANGE.NotObserved)
      : OBSERVED_AGE_RANGE.NotObserved,
    notes: notes.length > 0 ? notes : null,
    answers: buildSurveyAnswers(survey.questions, draft.answers),
  };
}

/** O corpo do POST: o conteúdo e a chave do aparelho, que o reenvio repete. */
export function buildPayload(
  survey: SurveyDto,
  draft: SurveyDraft,
  clientRequestId: string,
): SaveSurveyResponsePayload {
  return { ...buildContent(survey, draft), clientRequestId };
}

/** O formulário preenchido com uma entrevista gravada, para a correção (11/12/2026). */
export function draftFromResponse(response: SurveyResponseDto): SurveyDraft {
  const gender = enumCode(response.observedGender, CUSTOMER_GENDER) as CustomerGenderCode;
  const ageRange = enumCode(response.observedAgeRange, OBSERVED_AGE_RANGE) as ObservedAgeRangeCode;

  return {
    answers: surveyDraftFromRows(response.answers),
    gender: gender === CUSTOMER_GENDER.NotInformed ? null : gender,
    ageRange: ageRange === OBSERVED_AGE_RANGE.NotObserved ? null : ageRange,
    notes: response.notes ?? "",
  };
}

/**
 * Uma linha para a lista das últimas entrevistas: o perfil e a primeira
 * resposta, que na pesquisa do Natal separa cliente de não cliente.
 */
export function describeResponse(response: SurveyResponseDto): { profile: string; firstAnswer: string } {
  const gender = enumCode(response.observedGender, CUSTOMER_GENDER);
  const age = enumCode(response.observedAgeRange, OBSERVED_AGE_RANGE);
  const profile = [
    gender !== CUSTOMER_GENDER.NotInformed ? CUSTOMER_GENDER_LABEL[gender] : null,
    age !== OBSERVED_AGE_RANGE.NotObserved ? OBSERVED_AGE_RANGE_LABEL[age] : null,
  ]
    .filter(Boolean)
    .join(", ");

  const first = response.answers[0];
  const firstAnswer = first ? (first.optionLabel ?? first.textValue ?? "") : "";
  return { profile, firstAnswer };
}

/**
 * "12/12 09:30" a partir da hora da API, recortando a string: ela já vem no
 * horário da loja e sem fuso, e passar por `Date` deslocaria a hora em aparelho
 * fora de Brasília (armadilha 8 do CLAUDE.md do front).
 */
export function formatAnsweredAt(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  return match ? `${match[3]}/${match[2]} ${match[4]}:${match[5]}` : "";
}
