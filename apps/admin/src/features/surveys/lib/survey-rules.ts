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
  type SurveyAnswerPayload,
  type SurveyDto,
  type SurveyOptionDto,
  type SurveyQuestionDto,
  type SurveyQuestionTypeCode,
  type SurveyResponseContentPayload,
  type SurveyResponseDto,
} from "@workspace/api-client-react";
import type { DraftAnswer, DraftGaps, SurveyDraft } from "../types";

/**
 * Regras puras do formulário de pesquisa: quais perguntas aparecem, o que falta
 * e o que vai para a API. Sem React, para o teste cobrir a ramificação inteira.
 *
 * A visibilidade é a MESMA do servidor (`SurveyAnswerRules.cs`): uma passada na
 * ordem das perguntas, e a condição só enxerga o que foi marcado nas perguntas
 * visíveis anteriores — por isso ela encadeia. Se as duas divergirem, o servidor
 * recusa a entrevista na rua ("não se aplica"); daí o payload mandar só o que
 * está à vista.
 */

const EMPTY_ANSWER: DraftAnswer = { optionKeys: [], text: "" };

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
  return draft.answers[questionKey] ?? EMPTY_ANSWER;
}

/** A opção que pede texto ("Outro") está marcada nesta resposta. */
function textOptionSelected(question: SurveyQuestionDto, answer: DraftAnswer): boolean {
  return question.options.some((option) => option.allowsText && answer.optionKeys.includes(option.key));
}

/** O texto que conta: o da pergunta aberta, ou o do "Outro" marcado. Aparado; vazio = nenhum. */
function effectiveText(question: SurveyQuestionDto, answer: DraftAnswer): string {
  const isText = questionType(question) === SURVEY_QUESTION_TYPE.Text;
  return isText || textOptionSelected(question, answer) ? answer.text.trim() : "";
}

/** Respondida: alguma opção marcada, ou texto na pergunta aberta. */
export function isAnswered(question: SurveyQuestionDto, answer: DraftAnswer): boolean {
  return questionType(question) === SURVEY_QUESTION_TYPE.Text
    ? answer.text.trim().length > 0
    : answer.optionKeys.length > 0;
}

/** As perguntas à vista, na ordem da pesquisa. */
export function visibleQuestions(survey: SurveyDto, draft: SurveyDraft): SurveyQuestionDto[] {
  const chosen = new Map<string, string[]>();
  const visible: SurveyQuestionDto[] = [];

  for (const question of survey.questions) {
    const condition = question.showIf;
    const shown =
      condition == null ||
      (chosen.get(condition.questionKey) ?? []).some((key) => condition.optionKeys.includes(key));
    if (!shown) continue;

    visible.push(question);
    const answer = answerOf(draft, question.key);
    if (questionType(question) !== SURVEY_QUESTION_TYPE.Text && answer.optionKeys.length > 0) {
      chosen.set(question.key, answer.optionKeys);
    }
  }

  return visible;
}

/**
 * Marca ou desmarca uma opção.
 *
 * - Escolha única troca a marcada; tocar de novo na marcada desmarca (o toque
 *   errado se desfaz sem procurar outro botão).
 * - Múltipla acumula.
 * - Desmarcar o "Outro" apaga o texto dele: texto sem a opção não vai para a
 *   API, e ficar escondido na tela faria ele voltar sozinho num toque futuro.
 */
export function toggleOption(
  question: SurveyQuestionDto,
  answer: DraftAnswer,
  optionKey: string,
): DraftAnswer {
  const selected = answer.optionKeys.includes(optionKey);
  let optionKeys: string[];

  if (questionType(question) === SURVEY_QUESTION_TYPE.SingleChoice) {
    optionKeys = selected ? [] : [optionKey];
  } else {
    optionKeys = selected
      ? answer.optionKeys.filter((key) => key !== optionKey)
      : [...answer.optionKeys, optionKey];
  }

  const next = { ...answer, optionKeys };
  return textOptionSelected(question, next) ? next : { ...next, text: "" };
}

/** Os recados das opções marcadas (ex.: "Explique: Rua Paranaguá, 663..."). */
export function selectedHints(question: SurveyQuestionDto, answer: DraftAnswer): string[] {
  return question.options
    .filter((option) => option.hint && answer.optionKeys.includes(option.key))
    .map((option) => option.hint as string);
}

/** A opção que abre campo de texto, se estiver marcada. */
export function selectedTextOption(question: SurveyQuestionDto, answer: DraftAnswer): SurveyOptionDto | null {
  return (
    question.options.find((option) => option.allowsText && answer.optionKeys.includes(option.key)) ?? null
  );
}

/** O que falta: perguntas obrigatórias à vista sem resposta, e o perfil quando a pesquisa anota. */
export function draftGaps(survey: SurveyDto, draft: SurveyDraft): DraftGaps {
  const questionKeys = visibleQuestions(survey, draft)
    .filter((question) => question.required && !isAnswered(question, answerOf(draft, question.key)))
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

/**
 * O conteúdo da entrevista, igual na gravação e na correção: só as perguntas à
 * vista e respondidas, opções na ordem da pesquisa e texto só onde ele vale.
 * Pergunta escondida depois de respondida (a pessoa mudou a primeira resposta)
 * fica de fora — o servidor a recusaria.
 */
export function buildContent(survey: SurveyDto, draft: SurveyDraft): SurveyResponseContentPayload {
  const answers = visibleQuestions(survey, draft)
    .map((question): SurveyAnswerPayload | null => {
      const answer = answerOf(draft, question.key);
      if (!isAnswered(question, answer)) return null;

      const optionKeys = question.options
        .filter((option) => answer.optionKeys.includes(option.key))
        .map((option) => option.key);
      const text = effectiveText(question, answer);
      return { questionKey: question.key, optionKeys, text: text.length > 0 ? text : null };
    })
    .filter((answer): answer is SurveyAnswerPayload => answer !== null);

  const notes = draft.notes.trim();
  const profile = survey.collectsObservedProfile;

  return {
    observedGender: profile ? (draft.gender ?? CUSTOMER_GENDER.NotInformed) : CUSTOMER_GENDER.NotInformed,
    observedAgeRange: profile
      ? (draft.ageRange ?? OBSERVED_AGE_RANGE.NotObserved)
      : OBSERVED_AGE_RANGE.NotObserved,
    notes: notes.length > 0 ? notes : null,
    answers,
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

/**
 * O formulário preenchido com uma entrevista gravada, para a correção
 * (11/12/2026). As linhas da API são uma por opção marcada; o texto vem na
 * linha da pergunta aberta ou na do "Outro". Opção ou pergunta que saiu da
 * pesquisa entra no rascunho, mas não volta no envio: `buildContent` só manda o
 * que a definição de hoje tem.
 */
export function draftFromResponse(response: SurveyResponseDto): SurveyDraft {
  const answers: Record<string, DraftAnswer> = {};

  for (const row of response.answers) {
    const current = answers[row.questionKey] ?? EMPTY_ANSWER;
    answers[row.questionKey] = {
      optionKeys: row.optionKey ? [...current.optionKeys, row.optionKey] : current.optionKeys,
      text: row.textValue ?? current.text,
    };
  }

  const gender = enumCode(response.observedGender, CUSTOMER_GENDER) as CustomerGenderCode;
  const ageRange = enumCode(response.observedAgeRange, OBSERVED_AGE_RANGE) as ObservedAgeRangeCode;

  return {
    answers,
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
