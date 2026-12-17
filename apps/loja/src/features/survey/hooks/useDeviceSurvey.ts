import { useMemo } from "react";
import { useGetPublicSurvey, useGetPublicSurveyResponse } from "@workspace/api-client-react";
import { readDeviceToken } from "../lib/device-token";

/**
 * useDeviceSurvey
 *
 * A pesquisa do momento e o que este aparelho já respondeu nela. O formulário
 * só abre com as DUAS consultas resolvidas: abrir em branco enquanto a resposta
 * antiga não chegou (ou quando ela falhou) faria a pessoa responder de novo.
 */
export function useDeviceSurvey() {
  const surveyQuery = useGetPublicSurvey();
  const survey = surveyQuery.data ?? null;
  const surveyKey = survey?.key ?? "";

  const token = useMemo(() => (surveyKey ? readDeviceToken(surveyKey) : null), [surveyKey]);
  const responseQuery = useGetPublicSurveyResponse(surveyKey, token);

  const saved = responseQuery.data ?? null;

  return {
    survey,
    saved,
    /** Só vale com resposta gravada: código sem resposta é de tentativa que não entrou, ou de resposta excluída. */
    token: saved ? token : null,
    // `isPending`, e não `isLoading`: com a página escondida, a nova tentativa fica
    // em pausa, e aí `isLoading` é falso sem a resposta ter chegado. A consulta
    // desligada (sem código) fica pendente para sempre, daí a condição.
    isLoading:
      (surveyQuery.isPending && !surveyQuery.isError) ||
      (token !== null && responseQuery.isPending && !responseQuery.isError),
    isError: (surveyQuery.isError && !survey) || (responseQuery.isError && !saved),
    reload: () => {
      void surveyQuery.refetch();
      if (token) void responseQuery.refetch();
    },
  };
}
