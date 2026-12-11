/**
 * Pesquisas pelo celular (10/12/2026). A API manda a definição pronta de cada
 * pesquisa; daqui saem a lista, a definição, as entrevistas gravadas, os
 * resultados (11/12/2026) e as mutações de gravar, corrigir e excluir.
 *
 * Quem grava, corrige ou exclui invalida `getGetSurveysQueryKey` (os contadores
 * da lista e do formulário moram nas duas consultas de pesquisa),
 * `getGetSurveyResponsesQueryKey` (a lista e a entrevista aberta para correção)
 * e `getGetSurveyResultsQueryKey`.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiDelete, apiGetOrThrow, apiPost, apiPut, ApiError, mapPagedResult } from "../client";
import type {
  BackendPagedResult,
  QueryKey,
  SaveSurveyResponsePayload,
  SurveyDto,
  SurveyResponseDto,
  SurveyResultsDto,
  SurveySummaryDto,
  UiPagedResult,
  UpdateSurveyResponsePayload,
} from "../models";

type QueryOptions<T> = {
  query?: Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;
};

/**
 * Prefixo da lista E da definição de cada pesquisa: as duas levam os contadores
 * (total e hoje), então uma invalidação só atualiza as duas.
 */
export const getGetSurveysQueryKey = (): QueryKey => ["Surveys"];

/** Prefixo das entrevistas gravadas: a lista de cada pesquisa e a entrevista aberta para correção. */
export const getGetSurveyResponsesQueryKey = (): QueryKey => ["SurveyResponses"];

/** Prefixo dos resultados (os gráficos) de cada pesquisa. */
export const getGetSurveyResultsQueryKey = (): QueryKey => ["SurveyResults"];

/** As pesquisas do catálogo, com os contadores. */
export function useGetSurveys(options?: QueryOptions<SurveySummaryDto[]>) {
  return useQuery<SurveySummaryDto[], ApiError, SurveySummaryDto[], QueryKey>({
    queryKey: [...getGetSurveysQueryKey(), "list"],
    queryFn: () => apiGetOrThrow<SurveySummaryDto[]>("/Surveys"),
    ...options?.query,
  });
}

/** A definição da pesquisa para o formulário. 404 quando a chave não existe. */
export function useGetSurvey(key: string, options?: QueryOptions<SurveyDto>) {
  return useQuery<SurveyDto, ApiError, SurveyDto, QueryKey>({
    queryKey: [...getGetSurveysQueryKey(), "detail", key],
    queryFn: () => apiGetOrThrow<SurveyDto>(`/Surveys/${encodeURIComponent(key)}`),
    enabled: key.length > 0,
    ...options?.query,
  });
}

/** As entrevistas da pesquisa, da mais recente para a mais antiga. */
export function useGetSurveyResponses(
  key: string,
  params?: { page?: number; limit?: number },
  options?: QueryOptions<UiPagedResult<SurveyResponseDto>>,
) {
  return useQuery<UiPagedResult<SurveyResponseDto>, ApiError, UiPagedResult<SurveyResponseDto>, QueryKey>({
    queryKey: [...getGetSurveyResponsesQueryKey(), key, params ?? {}],
    queryFn: async () => {
      const result = await apiGetOrThrow<BackendPagedResult<SurveyResponseDto>>(
        `/Surveys/${encodeURIComponent(key)}/responses`,
        { page: params?.page ?? 1, size: params?.limit ?? 10 },
      );
      return mapPagedResult(result);
    },
    enabled: key.length > 0,
    ...options?.query,
  });
}

/** Uma entrevista, para a tela de correção. 404 quando não existe ou foi excluída. */
export function useGetSurveyResponse(id: number, options?: QueryOptions<SurveyResponseDto>) {
  return useQuery<SurveyResponseDto, ApiError, SurveyResponseDto, QueryKey>({
    queryKey: [...getGetSurveyResponsesQueryKey(), "detail", id],
    queryFn: () => apiGetOrThrow<SurveyResponseDto>(`/Surveys/responses/${id}`),
    enabled: Number.isInteger(id) && id > 0,
    ...options?.query,
  });
}

/** Os resultados da pesquisa, por pergunta, para os gráficos. */
export function useGetSurveyResults(key: string, options?: QueryOptions<SurveyResultsDto>) {
  return useQuery<SurveyResultsDto, ApiError, SurveyResultsDto, QueryKey>({
    queryKey: [...getGetSurveyResultsQueryKey(), key],
    queryFn: () => apiGetOrThrow<SurveyResultsDto>(`/Surveys/${encodeURIComponent(key)}/results`),
    enabled: key.length > 0,
    ...options?.query,
  });
}

/**
 * Grava uma entrevista. O reenvio com a mesma `clientRequestId` devolve a já
 * gravada, sem duplicar — por isso o formulário só troca a chave depois de um
 * envio que deu certo.
 * @throws {ApiError} Pesquisa encerrada, resposta que não cabe na pesquisa ou perfil não marcado.
 */
export async function createSurveyResponse(
  key: string,
  payload: SaveSurveyResponsePayload,
): Promise<SurveyResponseDto | null> {
  const response = await apiPost<SurveyResponseDto>(`/Surveys/${encodeURIComponent(key)}/responses`, payload);
  return response.data;
}

/**
 * Corrige uma entrevista gravada: perfil, observações e respostas inteiros,
 * conferidos contra a pesquisa como na gravação. O instante da entrevista não muda.
 * @throws {ApiError} Pesquisa encerrada, resposta que não cabe na pesquisa, perfil não marcado ou 404.
 */
export async function updateSurveyResponse(
  id: number,
  payload: UpdateSurveyResponsePayload,
): Promise<SurveyResponseDto | null> {
  const response = await apiPut<SurveyResponseDto>(`/Surveys/responses/${id}`, payload);
  return response.data;
}

/** Exclusão lógica da entrevista registrada por engano. */
export async function deleteSurveyResponse(id: number): Promise<void> {
  await apiDelete<null>(`/Surveys/responses/${id}`);
}
