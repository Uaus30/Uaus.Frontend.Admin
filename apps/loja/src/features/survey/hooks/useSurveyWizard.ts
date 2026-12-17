import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  getGetPublicSurveyResponseQueryKey,
  savePublicSurveyResponse,
  type PublicSurveyDto,
  type PublicSurveyResponseDto,
} from "@workspace/api-client-react";
import {
  buildSurveyAnswers,
  describeApiError,
  isMultipleSurveyQuestion,
  isSurveyQuestionAnswered,
  isTextSurveyQuestion,
  surveyAnswerOf,
  toggleSurveyOption,
  visibleSurveyQuestions,
  type SurveyDraftAnswers,
} from "@workspace/core";
import { createDeviceToken, saveDeviceToken } from "../lib/device-token";
import { startSurvey } from "../lib/inherited-answers";

/** Quanto a opção fica acesa antes de a próxima pergunta entrar. */
export const ADVANCE_DELAY_MS = 260;

/** Respondendo, já respondeu (volta ao link) ou acabou de enviar. */
export type SurveyStage = "form" | "answered" | "done";

interface WizardOptions {
  survey: PublicSurveyDto;
  /** O que este aparelho já respondeu. */
  saved: PublicSurveyResponseDto | null;
  /** O que respondeu na pesquisa de origem (`inheritsFrom`), para não perguntar de novo. */
  source: PublicSurveyResponseDto | null;
  /** O código com que respondeu; `null` para quem ainda não respondeu. */
  token: string | null;
}

/** A frase do erro de envio, na língua de quem está respondendo. */
function describeSaveError(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return "Muita gente está respondendo agora. Espere um minutinho e toque em Enviar de novo.";
  }
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return describeApiError(error);
  return "Não conseguimos enviar. Confira a internet e toque em Enviar de novo: suas respostas continuam aqui.";
}

/**
 * useSurveyWizard
 *
 * Uma pergunta por tela. A próxima depende do que foi respondido: a lista à
 * vista é recalculada a cada toque (regra do `core`, a mesma do servidor), e a
 * posição é guardada pela CHAVE da pergunta, não pelo número — mudar a primeira
 * resposta muda o tamanho da lista.
 *
 * Na escolha única o toque já leva adiante; sobra o "Continuar" para texto,
 * para o "Outro" e para quem voltou numa pergunta respondida.
 *
 * Pergunta com recado (`notice`) abre uma tela a mais depois da resposta, antes da
 * seguinte. É passagem, não pergunta: não conta no andamento.
 */
export function useSurveyWizard({ survey, saved, source, token }: WizardOptions) {
  const queryClient = useQueryClient();
  const [start] = useState(() => startSurvey(survey, saved, source));
  const [answers, setAnswers] = useState<SurveyDraftAnswers>(start.answers);
  const [stage, setStage] = useState<SurveyStage>(saved ? "answered" : "form");
  /** Está mudando uma resposta que já existe: o agradecimento diz "atualizadas". */
  const [isUpdate, setIsUpdate] = useState(saved !== null);
  const [currentKey, setCurrentKey] = useState(survey.questions[0]?.key ?? "");
  /** Na tela do recado da pergunta atual. */
  const [isNotice, setIsNotice] = useState(false);
  // O código da resposta: o que já existia, ou o criado no primeiro envio. Fica
  // num ref para a nova tentativa, depois de uma queda, regravar a mesma linha.
  const responseToken = useRef(token);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(advanceTimer.current), []);

  // Só as que se mostram. A visibilidade é calculada com todas, e o envio também:
  // a resposta aproveitada conta como qualquer outra.
  const listFor = useCallback(
    (draft: SurveyDraftAnswers) =>
      visibleSurveyQuestions(survey.questions, draft).filter((item) => !start.hiddenKeys.has(item.key)),
    [survey.questions, start],
  );
  const questions = useMemo(() => listFor(answers), [listFor, answers]);
  const index = Math.max(
    0,
    questions.findIndex((question) => question.key === currentKey),
  );
  const question = questions[index];
  const answer = surveyAnswerOf(answers, question.key);
  const isAnswered = isSurveyQuestionAnswered(question, answer);
  const isLast = index === questions.length - 1;

  const saveMutation = useMutation({
    // Sem sinal, falha e avisa. O padrão é esperar a rede voltar, e a pessoa ficaria
    // olhando "Enviando..." sem saber que pode tentar de novo.
    networkMode: "always",
    mutationFn: async () => {
      const currentToken = responseToken.current ?? createDeviceToken();
      responseToken.current = currentToken;
      // Antes do envio: se a internet cair depois de gravar, a próxima visita
      // acha a resposta em vez de abrir um formulário em branco.
      saveDeviceToken(survey.key, currentToken);
      const result = await savePublicSurveyResponse(survey.key, {
        responseToken: currentToken,
        answers: buildSurveyAnswers(survey.questions, answers),
      });
      return { currentToken, result };
    },
    onSuccess: ({ currentToken, result }) => {
      queryClient.setQueryData([...getGetPublicSurveyResponseQueryKey(), survey.key, currentToken], result);
      setStage("done");
    },
  });

  /** A pergunta seguinte na lista que vale para estas respostas, passando pelo recado. */
  function goNext(nextAnswers: SurveyDraftAnswers, afterNotice = false) {
    if (question.notice && !afterNotice) {
      setIsNotice(true);
      return;
    }
    setIsNotice(false);
    const list = listFor(nextAnswers);
    const next = list[list.findIndex((item) => item.key === question.key) + 1];
    if (next) setCurrentKey(next.key);
  }

  /** Toque numa opção. */
  function choose(optionKey: string) {
    if (saveMutation.isPending) return;
    clearTimeout(advanceTimer.current);

    const wasSelected = answer.optionKeys.includes(optionKey);
    const opensText = question.options.some((option) => option.key === optionKey && option.allowsText);
    const isSingle = !isMultipleSurveyQuestion(question);

    // Tocar de novo na resposta obrigatória confirma em vez de desmarcar: quem
    // volta para rever e toca no que já tinha marcado quer seguir.
    const confirms = isSingle && wasSelected && question.required;
    const next = confirms
      ? answers
      : { ...answers, [question.key]: toggleSurveyOption(question, answer, optionKey) };
    setAnswers(next);

    const removed = wasSelected && !confirms;
    if (isSingle && !opensText && !removed) {
      advanceTimer.current = setTimeout(() => goNext(next), ADVANCE_DELAY_MS);
    }
  }

  /** O texto da pergunta aberta ou do "Outro". */
  function setText(text: string) {
    setAnswers({ ...answers, [question.key]: { ...answer, text } });
  }

  /** "Continuar", "Pular" ou, na última, "Enviar". */
  function advance() {
    if (saveMutation.isPending || (question.required && !isAnswered)) return;
    clearTimeout(advanceTimer.current);
    const skipsNotice = isNotice || !isAnswered;
    if (isLast && (skipsNotice || !question.notice)) saveMutation.mutate();
    else goNext(answers, skipsNotice);
  }

  function back() {
    if (saveMutation.isPending) return;
    clearTimeout(advanceTimer.current);
    if (isNotice) setIsNotice(false);
    else if (index > 0) setCurrentKey(questions[index - 1].key);
  }

  /** Reabre o formulário preenchido, na primeira pergunta. */
  function edit() {
    setIsUpdate(true);
    saveMutation.reset();
    setIsNotice(false);
    setCurrentKey(survey.questions[0]?.key ?? "");
    setStage("form");
  }

  return {
    stage,
    question,
    answer,
    isText: isTextSurveyQuestion(question),
    isMultiple: isMultipleSurveyQuestion(question),
    isAnswered,
    /** O recado na tela, ou `null` quando é a pergunta que está. */
    notice: isNotice ? (question.notice ?? null) : null,
    isFirst: index === 0 && !isNotice,
    isLast,
    /** De 0 a 1, para a barra: cheia só depois do envio. */
    progress: index / questions.length,
    position: index + 1,
    total: questions.length,
    isUpdate,
    isSaving: saveMutation.isPending,
    saveError: saveMutation.isError ? describeSaveError(saveMutation.error) : null,
    choose,
    setText,
    advance,
    back,
    edit,
  };
}

export type SurveyWizard = ReturnType<typeof useSurveyWizard>;
