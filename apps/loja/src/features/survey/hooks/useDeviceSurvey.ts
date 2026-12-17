import { useMemo } from "react";
import { useGetPublicSurvey, useGetPublicSurveyResponse } from "@workspace/api-client-react";
import { readDeviceToken } from "../lib/device-token";

/**
 * useDeviceSurvey
 *
 * A pesquisa do endereço (sem chave, a do momento) e o que este aparelho já
 * respondeu nela. O formulário só abre com as DUAS consultas resolvidas: abrir em
 * branco enquanto a resposta antiga não chegou (ou quando ela falhou) faria a
 * pessoa responder de novo.
 *
 * Na continuação de outra pesquisa, espera também a resposta de lá. Essa, se
 * falhar, não impede nada: as perguntas que ela pouparia são feitas.
 */
export function useDeviceSurvey(requestedKey?: string) {
  const surveyQuery = useGetPublicSurvey(requestedKey);
  const survey = surveyQuery.data ?? null;
  const surveyKey = survey?.key ?? "";

  const token = useMemo(() => (surveyKey ? readDeviceToken(surveyKey) : null), [surveyKey]);
  const responseQuery = useGetPublicSurveyResponse(surveyKey, token);

  const sourceKey = survey?.inheritsFrom ?? "";
  const sourceToken = useMemo(() => (sourceKey ? readDeviceToken(sourceKey) : null), [sourceKey]);
  const sourceQuery = useGetPublicSurveyResponse(sourceKey, sourceToken);

  const saved = responseQuery.data ?? null;

  return {
    survey,
    saved,
    /** O que o aparelho respondeu na pesquisa de origem, para aproveitar. */
    source: sourceQuery.data ?? null,
    /** Só vale com resposta gravada: código sem resposta é de tentativa que não entrou, ou de resposta excluída. */
    token: saved ? token : null,
    // `isPending`, e não `isLoading`: com a página escondida, a nova tentativa fica
    // em pausa, e aí `isLoading` é falso sem a resposta ter chegado. A consulta
    // desligada (sem código) fica pendente para sempre, daí a condição.
    isLoading:
      (surveyQuery.isPending && !surveyQuery.isError) ||
      (token !== null && responseQuery.isPending && !responseQuery.isError) ||
      (sourceToken !== null && sourceQuery.isPending && !sourceQuery.isError),
    isError: (surveyQuery.isError && !survey) || (responseQuery.isError && !saved),
    reload: () => {
      void surveyQuery.refetch();
      if (token) void responseQuery.refetch();
    },
  };
}
