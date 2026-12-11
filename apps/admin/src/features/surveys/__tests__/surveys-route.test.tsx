import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { matchRoute, useRouter } from "wouter";
import { ROUTES } from "@/routes";
import {
  SURVEY_FORM_PATH,
  SURVEY_RESPONSE_EDIT_PATH,
  SURVEY_RESULTS_PATH,
  surveyFormPath,
  surveyResponseEditPath,
  surveyResultsPath,
} from "../surveys-route";

/**
 * Os caminhos das pesquisas (11/12/2026). O `<Switch>` do App fica com a
 * PRIMEIRA rota que casa; se o padrão do formulário (`/:key`) engolisse
 * `/natal-2026/resultados`, o botão "Resultados" abriria o formulário de novo.
 */

function firstMatch(path: string): string | undefined {
  const { result } = renderHook(() => useRouter());
  return ROUTES.find((route) => matchRoute(result.current.parser, route.matchPath ?? route.path, path)[0])
    ?.path;
}

describe("caminhos das pesquisas", () => {
  it("cada endereço abre a sua tela, e não a do formulário", () => {
    expect(firstMatch(surveyFormPath("natal-2026"))).toBe(SURVEY_FORM_PATH);
    expect(firstMatch(surveyResultsPath("natal-2026"))).toBe(SURVEY_RESULTS_PATH);
    expect(firstMatch(surveyResponseEditPath("natal-2026", 41))).toBe(SURVEY_RESPONSE_EDIT_PATH);
  });

  it("resultados e correção ficam fora do menu: chegam pelo formulário", () => {
    for (const path of [SURVEY_RESULTS_PATH, SURVEY_RESPONSE_EDIT_PATH]) {
      expect(ROUTES.find((route) => route.path === path)?.hidden).toBe(true);
    }
  });

  it("monta os endereços com a chave escapada", () => {
    expect(surveyResultsPath("natal-2026")).toBe("/marketing/pesquisas/natal-2026/resultados");
    expect(surveyResponseEditPath("natal 2026", 41)).toBe("/marketing/pesquisas/natal%202026/respostas/41");
  });
});
