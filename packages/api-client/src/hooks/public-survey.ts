/**
 * A pesquisa do site (`/pesquisa`), respondida sem login pela própria pessoa
 * (17/12/2026). Tudo com `auth: false`, como em `storefront.ts`.
 *
 * O código do aparelho vai no cabeçalho ou no corpo, nunca na URL: a API conta
 * as rotas por IP, e o código ali ligaria a resposta anônima a quem respondeu.
 */

import { useQuery } from "@tanstack/react-query";
import { apiGet, apiPut, type ApiError } from "../client";
import type {
  PublicSurveyDto,
  PublicSurveyResponseDto,
  QueryKey,
  SavePublicSurveyResponsePayload,
} from "../models";

const surveyPath = (surveyKey: string) => `/Storefront/survey/${encodeURIComponent(surveyKey)}`;
const responsePath = (surveyKey: string) => `${surveyPath(surveyKey)}/response`;

/**
 * Sem sinal, a consulta FALHA em vez de pausar (o padrão do React Query). Pausada,
 * ela não está carregando nem com erro, e o site abriria um formulário em branco
 * para quem já respondeu.
 */
const FAIL_WHEN_OFFLINE = { networkMode: "always" } as const;

/** Prefixo da pesquisa do site. */
export const getGetPublicSurveyQueryKey = (): QueryKey => ["public-survey"];

/** Prefixo do que este aparelho respondeu. */
export const getGetPublicSurveyResponseQueryKey = (): QueryKey => ["public-survey-response"];

/**
 * A pesquisa da chave, ou a do momento sem chave; `null` (204) quando não há. Sem
 * `staleTime` de catálogo: ela pode ter sido encerrada desde a última visita.
 */
export function useGetPublicSurvey(surveyKey?: string) {
  return useQuery<PublicSurveyDto | null, ApiError>({
    queryKey: [...getGetPublicSurveyQueryKey(), surveyKey ?? null],
    queryFn: () =>
      apiGet<PublicSurveyDto>(surveyKey ? surveyPath(surveyKey) : "/Storefront/survey", undefined, {
        auth: false,
      }),
    staleTime: 0,
    ...FAIL_WHEN_OFFLINE,
  });
}

/**
 * O que este aparelho respondeu, ou `null` (204): código que nunca gravou, ou
 * resposta excluída no admin. Sem código, não consulta.
 */
export function useGetPublicSurveyResponse(surveyKey: string, responseToken: string | null) {
  return useQuery<PublicSurveyResponseDto | null, ApiError>({
    queryKey: [...getGetPublicSurveyResponseQueryKey(), surveyKey, responseToken],
    queryFn: () =>
      apiGet<PublicSurveyResponseDto>(responsePath(surveyKey), undefined, {
        auth: false,
        headers: { "X-Survey-Token": responseToken ?? "" },
      }),
    enabled: surveyKey.length > 0 && responseToken !== null,
    staleTime: 0,
    ...FAIL_WHEN_OFFLINE,
  });
}

/**
 * Grava a resposta do aparelho, ou troca a que ele já deu. Repetir dá no mesmo.
 * @throws {ApiError} Pesquisa encerrada, resposta que não cabe, ou envios demais (429).
 */
export async function savePublicSurveyResponse(
  surveyKey: string,
  payload: SavePublicSurveyResponsePayload,
): Promise<PublicSurveyResponseDto | null> {
  const response = await apiPut<PublicSurveyResponseDto>(responsePath(surveyKey), payload, { auth: false });
  return response.data;
}
