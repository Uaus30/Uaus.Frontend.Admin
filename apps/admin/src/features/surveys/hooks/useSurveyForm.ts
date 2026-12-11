import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createSurveyResponse,
  deleteSurveyResponse,
  getGetSurveyResponsesQueryKey,
  getGetSurveysQueryKey,
  useGetSurvey,
  getGetSurveyResultsQueryKey,
  useGetSurveyResponses,
  type SurveyResponseDto,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { buildPayload } from "../lib/survey-rules";
import { useSurveyDraft, type SubmitAttempt } from "./useSurveyDraft";

export type { SubmitAttempt } from "./useSurveyDraft";

/** Quantas entrevistas recentes aparecem embaixo do formulário, para conferir e excluir. */
export const RECENT_RESPONSES = 5;

export interface SurveyFormOptions {
  /**
   * Gravou: a tela volta para a primeira pergunta. Sem isso, o formulário limpo
   * ficava rolado no pé (onde está o "Salvar"), e a cada entrevista era preciso
   * subir a tela inteira para começar (smoke de 10/12/2026).
   */
  onSaved?: () => void;
}

/**
 * useSurveyForm
 *
 * Controlador do formulário de uma pesquisa, feito para entrevistar uma pessoa
 * atrás da outra, no celular, na rua:
 *
 * - **A chave do envio só muda depois de gravar.** Se o 4G cair no meio, o
 *   formulário continua preenchido e o "Salvar" de novo manda a mesma chave — o
 *   servidor devolve a entrevista já gravada em vez de contar duas.
 * - **Gravou, limpa.** O formulário volta em branco, com chave nova, o aviso
 *   diz o número da entrevista e `onSaved` leva a tela de volta ao topo.
 * - **O que falta aparece no toque em "Salvar"**, não antes: pergunta pintada
 *   de vermelho enquanto a pessoa ainda fala é ruído.
 */
export function useSurveyForm(surveyKey: string, options?: SurveyFormOptions) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const surveyQuery = useGetSurvey(surveyKey);
  const recentQuery = useGetSurveyResponses(surveyKey, { page: 1, limit: RECENT_RESPONSES });
  const survey = surveyQuery.data ?? null;

  const form = useSurveyDraft(survey);
  const [clientRequestId, setClientRequestId] = useState(() => crypto.randomUUID());

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetSurveysQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetSurveyResponsesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetSurveyResultsQueryKey() }),
    ]);

  const saveMutation = useMutation({
    mutationFn: (input: { payload: ReturnType<typeof buildPayload> }) =>
      createSurveyResponse(surveyKey, input.payload),
    onSuccess: (saved) => {
      form.reset();
      setClientRequestId(crypto.randomUUID());
      toast({
        title: saved ? `Resposta nº ${saved.number} salva.` : "Resposta salva.",
        description: "Formulário limpo para a próxima pessoa.",
      });
      options?.onSaved?.();
      // Sem `await`: o React Query segura a mutação em "Salvando..." até a
      // promessa do onSuccess acabar, e no 4G da rua a recarga dos contadores
      // travaria a próxima entrevista por segundos depois de já ter gravado.
      void invalidate();
    },
    onError: (error: unknown) => {
      toast({
        title: "A resposta não foi salva",
        description: `${describeApiError(error)} O formulário continua preenchido: toque em Salvar de novo.`,
        error,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (response: SurveyResponseDto) => deleteSurveyResponse(response.id),
    onSuccess: async (_result, response) => {
      toast({ title: `Resposta nº ${response.number} excluída.` });
      await invalidate();
    },
    onError: (error: unknown) => {
      toast({
        title: "Erro ao excluir a resposta",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  /**
   * Toque em "Salvar". Faltando algo, não envia: marca o que falta e devolve a
   * âncora do primeiro, para a tela rolar até ele.
   */
  function submit(): SubmitAttempt {
    if (!survey || saveMutation.isPending) return { ok: true };

    const attempt = form.check();
    if (!attempt.ok) return attempt;

    saveMutation.mutate({ payload: buildPayload(survey, form.draft, clientRequestId) });
    return { ok: true };
  }

  /**
   * Começa de novo sem gravar (a pessoa desistiu no meio). A chave do envio
   * TAMBÉM troca: se um "Salvar" anterior caiu depois de gravar no servidor, a
   * próxima entrevista com a mesma chave voltaria como "já gravada" — e sumiria.
   */
  function clear() {
    form.reset();
    setClientRequestId(crypto.randomUUID());
  }

  return {
    survey,
    isLoading: surveyQuery.isLoading,
    loadError: surveyQuery.error,
    reload: () => void surveyQuery.refetch(),
    draft: form.draft,
    questions: form.questions,
    gaps: form.gaps,
    showGaps: form.showGaps,
    toggle: form.toggle,
    setText: form.setText,
    setGender: form.setGender,
    setAgeRange: form.setAgeRange,
    setNotes: form.setNotes,
    submit,
    clear,
    isSaving: saveMutation.isPending,
    recent: recentQuery.data?.data ?? [],
    isLoadingRecent: recentQuery.isLoading,
    deleteResponse: (response: SurveyResponseDto) => deleteMutation.mutateAsync(response),
    isDeleting: deleteMutation.isPending,
  };
}
