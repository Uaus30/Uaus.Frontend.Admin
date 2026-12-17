import type { PublicSurveyDto, PublicSurveyResponseDto } from "@workspace/api-client-react";
import { isSurveyQuestionAnswered, surveyAnswerOf, surveyDraftFromRows } from "@workspace/core";
import type { SurveyDraftAnswers } from "@workspace/core";

export interface InitialSurvey {
  /** O rascunho de partida: o que já foi respondido aqui e o que veio da outra pesquisa. */
  answers: SurveyDraftAnswers;
  /** Perguntas que não aparecem: a resposta delas já veio. Vão no envio do mesmo jeito. */
  hiddenKeys: ReadonlySet<string>;
}

/**
 * O ponto de partida do formulário, aproveitando o que este aparelho respondeu na
 * pesquisa de origem (pedido do dono, 17/12/2026: frequência, idade e gênero da do
 * grupo valem para a da Uaus+, sem perguntar de novo).
 *
 * - A origem manda: quem corrigiu a idade lá leva a correção no próximo envio daqui.
 * - Opcional pulada na origem continua escondida: a pessoa já escolheu não dizer.
 * - Obrigatória sem resposta na origem aparece, senão o servidor recusaria o envio.
 * - Sem resposta na origem (link direto), nada se esconde.
 */
export function startSurvey(
  survey: PublicSurveyDto,
  saved: PublicSurveyResponseDto | null,
  source: PublicSurveyResponseDto | null,
): InitialSurvey {
  const answers = saved ? surveyDraftFromRows(saved.answers) : {};
  const hiddenKeys = new Set<string>();
  if (!source) return { answers, hiddenKeys };

  const sourceAnswers = surveyDraftFromRows(source.answers);
  for (const question of survey.questions) {
    if (!question.inherited) continue;

    const answer = surveyAnswerOf(sourceAnswers, question.key);
    const isAnswered = isSurveyQuestionAnswered(question, answer);
    if (!isAnswered && question.required) continue;

    hiddenKeys.add(question.key);
    if (isAnswered) answers[question.key] = answer;
    else delete answers[question.key];
  }
  return { answers, hiddenKeys };
}
