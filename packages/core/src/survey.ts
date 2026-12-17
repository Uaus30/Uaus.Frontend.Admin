/**
 * As regras de uma pesquisa sendo preenchida: quais perguntas aparecem, o que
 * está respondido e o que vai para a API.
 *
 * Subiu do admin em 17/12/2026, quando o site passou a ter pesquisa respondida
 * pela própria pessoa. A visibilidade é a MESMA do servidor
 * (`SurveyAnswerRules.cs`): uma passada na ordem das perguntas, e a condição só
 * enxerga o que foi marcado nas perguntas visíveis anteriores — por isso ela
 * encadeia. Divergindo, o servidor recusa a resposta inteira ("não se aplica");
 * com uma cópia no admin e outra no site, seriam três lugares para errar.
 *
 * Os tipos são estruturais (o mínimo que a regra lê) porque o `core` não
 * depende do api-client; os DTOs de lá encaixam aqui.
 */

export interface SurveyRuleOption {
  key: string;
  allowsText: boolean;
}

export interface SurveyRuleQuestion {
  key: string;
  /** `SurveyQuestionType`: a API manda o nome; o código também é aceito. */
  type?: string | number | null;
  required: boolean;
  options: SurveyRuleOption[];
  showIf?: { questionKey: string; optionKeys: string[] } | null;
}

/** O que está marcado numa pergunta. */
export interface SurveyDraftAnswer {
  /** As opções marcadas, na ordem do toque. */
  optionKeys: string[];
  /** O texto da pergunta aberta, ou o complemento da opção "Outro". */
  text: string;
}

/** Por chave de pergunta. Pergunta nunca tocada não tem entrada. */
export type SurveyDraftAnswers = Record<string, SurveyDraftAnswer>;

const EMPTY_ANSWER: SurveyDraftAnswer = { optionKeys: [], text: "" };

const isType = (question: SurveyRuleQuestion, name: string, code: number) =>
  question.type === name || Number(question.type) === code;

/** Pergunta de texto livre. */
export function isTextSurveyQuestion(question: SurveyRuleQuestion): boolean {
  return isType(question, "Text", 3);
}

/** Pergunta que aceita mais de uma opção. */
export function isMultipleSurveyQuestion(question: SurveyRuleQuestion): boolean {
  return isType(question, "MultipleChoice", 2);
}

/** O que está marcado na pergunta; vazio quando nunca foi tocada. */
export function surveyAnswerOf(answers: SurveyDraftAnswers, questionKey: string): SurveyDraftAnswer {
  return answers[questionKey] ?? EMPTY_ANSWER;
}

/** A opção que abre campo de texto ("Outro"), se estiver marcada. */
export function selectedSurveyTextOption<O extends SurveyRuleOption>(
  question: { options: O[] },
  answer: SurveyDraftAnswer,
): O | null {
  return (
    question.options.find((option) => option.allowsText && answer.optionKeys.includes(option.key)) ?? null
  );
}

/** Respondida: alguma opção marcada, ou texto na pergunta aberta. */
export function isSurveyQuestionAnswered(question: SurveyRuleQuestion, answer: SurveyDraftAnswer): boolean {
  return isTextSurveyQuestion(question) ? answer.text.trim().length > 0 : answer.optionKeys.length > 0;
}

/** As perguntas à vista, na ordem da pesquisa. */
export function visibleSurveyQuestions<Q extends SurveyRuleQuestion>(
  questions: Q[],
  answers: SurveyDraftAnswers,
): Q[] {
  const chosen = new Map<string, string[]>();
  const visible: Q[] = [];

  for (const question of questions) {
    const condition = question.showIf;
    const shown =
      condition == null ||
      (chosen.get(condition.questionKey) ?? []).some((key) => condition.optionKeys.includes(key));
    if (!shown) continue;

    visible.push(question);
    const answer = surveyAnswerOf(answers, question.key);
    if (!isTextSurveyQuestion(question) && answer.optionKeys.length > 0) {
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
export function toggleSurveyOption(
  question: SurveyRuleQuestion,
  answer: SurveyDraftAnswer,
  optionKey: string,
): SurveyDraftAnswer {
  const selected = answer.optionKeys.includes(optionKey);
  let optionKeys: string[];

  if (isMultipleSurveyQuestion(question)) {
    optionKeys = selected
      ? answer.optionKeys.filter((key) => key !== optionKey)
      : [...answer.optionKeys, optionKey];
  } else {
    optionKeys = selected ? [] : [optionKey];
  }

  const next = { ...answer, optionKeys };
  return selectedSurveyTextOption(question, next) ? next : { ...next, text: "" };
}

/**
 * As respostas como a API as quer: só as perguntas à vista e respondidas,
 * opções na ordem da pesquisa e texto só onde ele vale. Pergunta escondida
 * depois de respondida (a pessoa mudou a primeira resposta) fica de fora — o
 * servidor a recusaria.
 */
export function buildSurveyAnswers(
  questions: SurveyRuleQuestion[],
  answers: SurveyDraftAnswers,
): { questionKey: string; optionKeys: string[]; text: string | null }[] {
  return visibleSurveyQuestions(questions, answers)
    .filter((question) => isSurveyQuestionAnswered(question, surveyAnswerOf(answers, question.key)))
    .map((question) => {
      const answer = surveyAnswerOf(answers, question.key);
      const takesText = isTextSurveyQuestion(question) || selectedSurveyTextOption(question, answer) !== null;
      const text = takesText ? answer.text.trim() : "";
      return {
        questionKey: question.key,
        optionKeys: question.options
          .filter((option) => answer.optionKeys.includes(option.key))
          .map((option) => option.key),
        text: text.length > 0 ? text : null,
      };
    });
}

/**
 * O rascunho a partir das linhas gravadas (uma por opção marcada; o texto vem
 * na linha da pergunta aberta ou na do "Outro"). Opção ou pergunta que saiu da
 * pesquisa entra no rascunho, mas não volta no envio: `buildSurveyAnswers` só
 * manda o que a definição de hoje tem.
 */
export function surveyDraftFromRows(
  rows: { questionKey: string; optionKey?: string | null; textValue?: string | null }[],
): SurveyDraftAnswers {
  const answers: SurveyDraftAnswers = {};
  for (const row of rows) {
    const current = surveyAnswerOf(answers, row.questionKey);
    answers[row.questionKey] = {
      optionKeys: row.optionKey ? [...current.optionKeys, row.optionKey] : current.optionKeys,
      text: row.textValue ?? current.text,
    };
  }
  return answers;
}
