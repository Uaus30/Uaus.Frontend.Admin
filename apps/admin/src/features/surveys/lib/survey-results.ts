import {
  CUSTOMER_GENDER,
  CUSTOMER_GENDER_LABEL,
  OBSERVED_AGE_RANGE,
  OBSERVED_AGE_RANGE_LABEL,
  SURVEY_QUESTION_TYPE,
  enumCode,
  type SurveyQuestionResultDto,
  type SurveyResultsDto,
} from "@workspace/api-client-react";

/**
 * Regras puras da tela de resultados (11/12/2026): o que cada barra mostra e em
 * que ordem. Os gráficos são fixos por pergunta, a pedido do dono; quando vier
 * outra pesquisa, ele decide como organizar os painéis.
 */

/** Uma barra: a opção, quantos marcaram e a fatia sobre a base. */
export interface ResultBar {
  key: string;
  label: string;
  count: number;
  /** De 0 a 1, sobre quem respondeu a pergunta (ou sobre o total do perfil). */
  share: number;
}

/** O tipo da pergunta, aceitando o nome que a API manda ou o código. */
function typeOf(question: SurveyQuestionResultDto): number {
  return enumCode(question.type, SURVEY_QUESTION_TYPE);
}

/** Pergunta de texto livre: vira lista de respostas, não gráfico. */
export function isTextQuestion(question: SurveyQuestionResultDto): boolean {
  return typeOf(question) === SURVEY_QUESTION_TYPE.Text;
}

/** Múltipla escolha: a soma das barras passa de 100%, e a tela avisa. */
export function isMultipleChoice(question: SurveyQuestionResultDto): boolean {
  return typeOf(question) === SURVEY_QUESTION_TYPE.MultipleChoice;
}

/**
 * As barras de uma pergunta de escolha, com a porcentagem sobre quem RESPONDEU
 * a pergunta (não sobre o total de entrevistas: a pergunta condicional só
 * aparece para parte das pessoas).
 *
 * Escolha única fica na ordem da pesquisa, que é uma escala ("várias vezes",
 * "uma ou duas", "nunca"); reordenar pelo tamanho embaralharia a escala.
 * Múltipla escolha é uma lista de assuntos sem ordem própria: vai do mais
 * citado ao menos citado, e o empate mantém a ordem da pesquisa.
 */
export function questionBars(question: SurveyQuestionResultDto): ResultBar[] {
  const base = question.respondents;
  const bars = question.options.map((option) => ({
    key: option.key,
    label: option.label,
    count: option.count,
    share: base > 0 ? option.count / base : 0,
  }));

  return isMultipleChoice(question) ? [...bars].sort((a, b) => b.count - a.count) : bars;
}

/** As barras do perfil anotado, com a fatia sobre o total da dimensão. */
export function profileBars(results: SurveyResultsDto): { genders: ResultBar[]; ageRanges: ResultBar[] } {
  const toBars = (rows: Array<{ code: number; count: number }>, labels: Record<number, string>) => {
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    return rows.map((row) => ({
      key: String(row.code),
      label: labels[row.code] ?? String(row.code),
      count: row.count,
      share: total > 0 ? row.count / total : 0,
    }));
  };

  return {
    genders: toBars(
      results.genders.map((row) => ({ code: enumCode(row.gender, CUSTOMER_GENDER), count: row.count })),
      CUSTOMER_GENDER_LABEL,
    ),
    ageRanges: toBars(
      results.ageRanges.map((row) => ({
        code: enumCode(row.ageRange, OBSERVED_AGE_RANGE),
        count: row.count,
      })),
      OBSERVED_AGE_RANGE_LABEL,
    ),
  };
}

/** "40%", arredondado ao inteiro: com dezenas de entrevistas, casa decimal é ruído. */
export function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** "10/12" a partir da hora da API, recortando a string (armadilha 8: sem `Date`). */
export function formatDay(value: string | null | undefined): string {
  const match = value ? /^\d{4}-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? `${match[2]}/${match[1]}` : "";
}

/** "de 10/12 a 12/12", ou "em 10/12" quando tudo foi num dia; vazio sem entrevista. */
export function describePeriod(results: SurveyResultsDto): string {
  const first = formatDay(results.firstAnsweredAt);
  const last = formatDay(results.lastAnsweredAt);
  if (!first || !last) return "";
  return first === last ? `em ${first}` : `de ${first} a ${last}`;
}
