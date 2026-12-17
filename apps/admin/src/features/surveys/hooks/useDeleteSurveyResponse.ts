import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  deleteSurveyResponse,
  getGetSurveyResponsesQueryKey,
  getGetSurveyResultsQueryKey,
  getGetSurveysQueryKey,
} from "@workspace/api-client-react";
import { describeApiError } from "@workspace/core";
import { useToast } from "@workspace/ui";
import type { SurveyResponseDto } from "../types";

/**
 * useDeleteSurveyResponse
 *
 * A exclusão de uma resposta, igual embaixo do formulário da entrevista (a salva
 * por engano) e nos resultados da pesquisa do site (a de brincadeira: o link é
 * aberto).
 */
export function useDeleteSurveyResponse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: (response: SurveyResponseDto) => deleteSurveyResponse(response.id),
    onSuccess: async (_result, response) => {
      toast({ title: `Resposta nº ${response.number} excluída.` });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetSurveysQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetSurveyResponsesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetSurveyResultsQueryKey() }),
      ]);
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

  return { deleteResponse: mutation.mutateAsync, isDeleting: mutation.isPending };
}
