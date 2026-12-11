import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetSurveyResponsesQueryKey,
  getGetSurveyResultsQueryKey,
  getGetSurveysQueryKey,
  updateSurveyResponse,
  useGetSurvey,
  useGetSurveyResponse,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { buildContent, draftFromResponse } from "../lib/survey-rules";
import type { SurveyDto, SurveyResponseDto } from "../types";
import { useSurveyDraft, type SubmitAttempt } from "./useSurveyDraft";

/**
 * useSurveyResponseToEdit
 *
 * Carrega a pesquisa e a entrevista a corrigir. A tela só monta o formulário
 * depois que as duas chegam: o rascunho nasce da entrevista gravada, uma vez, e
 * não é reescrito por uma recarga no meio da correção.
 */
export function useSurveyResponseToEdit(surveyKey: string, responseId: number) {
  const surveyQuery = useGetSurvey(surveyKey);
  const responseQuery = useGetSurveyResponse(responseId);
  const survey = surveyQuery.data ?? null;
  const response = responseQuery.data ?? null;

  return {
    survey,
    response,
    isLoading: surveyQuery.isLoading || responseQuery.isLoading,
    loadError: surveyQuery.error ?? responseQuery.error,
    /** A entrevista é de outra pesquisa: o endereço foi montado à mão. */
    isMismatch: survey !== null && response !== null && response.surveyKey !== survey.key,
    reload: () => {
      void surveyQuery.refetch();
      void responseQuery.refetch();
    },
  };
}

export interface SurveyResponseEditOptions {
  /** Gravou: a tela volta aos resultados. */
  onSaved?: () => void;
}

/**
 * useSurveyResponseEdit
 *
 * A correção de uma entrevista gravada (11/12/2026): os mesmos cartões da
 * entrevista nova, já preenchidos. O envio troca a entrevista inteira — perfil,
 * observações e respostas — e o servidor confere tudo contra a pesquisa de novo,
 * como na gravação. O instante da entrevista não muda.
 *
 * Gravou, invalida as três consultas: contadores, lista das últimas e
 * resultados — a correção pode mudar a primeira resposta e, com ela, todos os
 * gráficos condicionais.
 */
export function useSurveyResponseEdit(
  survey: SurveyDto,
  response: SurveyResponseDto,
  options?: SurveyResponseEditOptions,
) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const form = useSurveyDraft(survey, () => draftFromResponse(response));

  const saveMutation = useMutation({
    mutationFn: (payload: ReturnType<typeof buildContent>) => updateSurveyResponse(response.id, payload),
    onSuccess: async (saved) => {
      toast({ title: `Resposta nº ${saved?.number ?? response.number} corrigida.` });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetSurveysQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetSurveyResponsesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetSurveyResultsQueryKey() }),
      ]);
      options?.onSaved?.();
    },
    onError: (error: unknown) => {
      toast({
        title: "A correção não foi salva",
        description: `${describeApiError(error)} O formulário continua preenchido: toque em Salvar de novo.`,
        error,
        variant: "destructive",
      });
    },
  });

  /** Toque em "Salvar correção". Faltando algo, não envia e devolve onde rolar. */
  function submit(): SubmitAttempt {
    if (saveMutation.isPending) return { ok: true };

    const attempt = form.check();
    if (!attempt.ok) return attempt;

    saveMutation.mutate(buildContent(survey, form.draft));
    return { ok: true };
  }

  return { ...form, submit, isSaving: saveMutation.isPending };
}
