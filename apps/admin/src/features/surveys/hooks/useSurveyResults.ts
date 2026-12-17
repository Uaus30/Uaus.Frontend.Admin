import { useGetSurveyResponses, useGetSurveyResults } from "@workspace/api-client-react";
import { useDeleteSurveyResponse } from "./useDeleteSurveyResponse";

/** Quantas das últimas respostas do site a tela lista, para achar a de brincadeira. */
const RECENT_PUBLIC_RESPONSES = 10;

/**
 * useSurveyResults
 *
 * A tela de resultados (11/12/2026): os números por pergunta, somados no
 * servidor sobre as entrevistas não excluídas, e a última entrevista, que é a
 * que o dono quer poder corrigir logo depois de gravar.
 *
 * A última vem da mesma lista do formulário (página 1, uma linha): é a mesma
 * consulta que a gravação e a correção já invalidam. Na pesquisa do site
 * (17/12/2026) não há formulário no admin, e a lista das últimas vem para cá.
 */
export function useSurveyResults(surveyKey: string) {
  const resultsQuery = useGetSurveyResults(surveyKey);
  const isPublic = resultsQuery.data?.isPublic === true;
  const lastQuery = useGetSurveyResponses(surveyKey, {
    page: 1,
    limit: isPublic ? RECENT_PUBLIC_RESPONSES : 1,
  });
  const { deleteResponse, isDeleting } = useDeleteSurveyResponse();

  return {
    results: resultsQuery.data ?? null,
    isLoading: resultsQuery.isLoading,
    loadError: resultsQuery.error,
    reload: () => {
      void resultsQuery.refetch();
      void lastQuery.refetch();
    },
    last: lastQuery.data?.data[0] ?? null,
    /** As últimas da pesquisa do site, com a exclusão. Na da rua, a lista fica no formulário. */
    recent: isPublic ? (lastQuery.data?.data ?? []) : [],
    isLoadingLast: lastQuery.isLoading,
    deleteResponse,
    isDeleting,
  };
}
