import { useGetSurveyResponses, useGetSurveyResults } from "@workspace/api-client-react";

/**
 * useSurveyResults
 *
 * A tela de resultados (11/12/2026): os números por pergunta, somados no
 * servidor sobre as entrevistas não excluídas, e a última entrevista, que é a
 * que o dono quer poder corrigir logo depois de gravar.
 *
 * A última vem da mesma lista do formulário (página 1, uma linha): é a mesma
 * consulta que a gravação e a correção já invalidam.
 */
export function useSurveyResults(surveyKey: string) {
  const resultsQuery = useGetSurveyResults(surveyKey);
  const lastQuery = useGetSurveyResponses(surveyKey, { page: 1, limit: 1 });

  return {
    results: resultsQuery.data ?? null,
    isLoading: resultsQuery.isLoading,
    loadError: resultsQuery.error,
    reload: () => {
      void resultsQuery.refetch();
      void lastQuery.refetch();
    },
    last: lastQuery.data?.data[0] ?? null,
    isLoadingLast: lastQuery.isLoading,
  };
}
