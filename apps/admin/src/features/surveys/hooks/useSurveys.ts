import { useGetSurveys } from "@workspace/api-client-react";

/**
 * A lista de Marketing › Pesquisas: as pesquisas do catálogo da API, com quantas
 * entrevistas cada uma tem (total e hoje).
 */
export function useSurveys() {
  const query = useGetSurveys();

  return {
    surveys: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    reload: () => void query.refetch(),
  };
}
