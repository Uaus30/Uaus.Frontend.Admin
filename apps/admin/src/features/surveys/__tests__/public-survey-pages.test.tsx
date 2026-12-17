import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import type { SurveyResultsDto, SurveySummaryDto } from "@workspace/api-client-react";
import SurveyFormPage from "@/pages/survey-form";
import SurveyResponseEditPage from "@/pages/survey-response-edit";
import SurveyResultsPage from "@/pages/survey-results";
import { SurveyListCard } from "../components/SurveyListCard";
import { natalSurvey } from "../lib/__tests__/survey-fixture";
import { SURVEY_FORM_PATH, SURVEY_RESPONSE_EDIT_PATH, SURVEY_RESULTS_PATH } from "../surveys-route";

/**
 * A pesquisa do site no admin (17/12/2026): sem formulário e sem correção, com o
 * link para o grupo e a exclusão da resposta de brincadeira. E a da rua, igual a
 * antes.
 */

const mocks = vi.hoisted(() => ({
  useGetSurvey: vi.fn(),
  useGetSurveyResponse: vi.fn(),
  useGetSurveyResponses: vi.fn(),
  useGetSurveyResults: vi.fn(),
  deleteSurveyResponse: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  ...mocks,
}));

vi.mock("../lib/survey-link", () => ({ surveySiteUrl: (path: string) => `https://uaus.com.br${path}` }));

const KEY = "grupo-whatsapp-2026";
const response = {
  id: 7,
  surveyKey: KEY,
  number: 1,
  answeredAt: "2026-12-17T19:30:00",
  observedGender: "NotInformed",
  observedAgeRange: "NotObserved",
  answers: [
    {
      questionKey: "purchase_frequency",
      optionKey: "monthly",
      questionLabel: "Com que frequência?",
      optionLabel: "Uma vez por mês",
    },
  ],
};

const results = (isPublic: boolean): SurveyResultsDto => ({
  surveyKey: KEY,
  title: "Grupo do WhatsApp",
  isOpen: true,
  isPublic,
  ...(isPublic ? { sitePath: "/pesquisa" } : {}),
  totalResponses: 1,
  todayResponses: 1,
  questions: [],
  genders: [],
  ageRanges: [],
  notes: [],
});

const query = (data: unknown) => ({ data, isLoading: false, error: null, refetch: vi.fn() });

function open(path: string) {
  const location = memoryLocation({ path, record: true });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Router hook={location.hook}>
        <Route path={SURVEY_RESULTS_PATH} component={SurveyResultsPage} />
        <Route path={SURVEY_RESPONSE_EDIT_PATH} component={SurveyResponseEditPage} />
        <Route path={SURVEY_FORM_PATH} component={SurveyFormPage} />
      </Router>
    </QueryClientProvider>,
  );
  return location;
}

describe("pesquisa do site no admin", () => {
  beforeEach(() => {
    mocks.useGetSurvey.mockReturnValue(query({ ...natalSurvey, key: KEY, isPublic: true }));
    mocks.useGetSurveyResponse.mockReturnValue(query(response));
    mocks.useGetSurveyResponses.mockReturnValue(query({ data: [response] }));
    mocks.useGetSurveyResults.mockReturnValue(query(results(true)));
    mocks.deleteSurveyResponse.mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("mostra o link e não oferece o Editar", () => {
    open(`/marketing/pesquisas/${KEY}/resultados`);
    expect(screen.getByText("uaus.com.br/pesquisa")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Abrir" }).getAttribute("href")).toBe(
      "https://uaus.com.br/pesquisa",
    );
    expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Pesquisas" })).toBeTruthy();
  });

  it("exclui a resposta de brincadeira, com confirmação", async () => {
    open(`/marketing/pesquisas/${KEY}/resultados`);
    fireEvent.click(screen.getByRole("button", { name: "Excluir a resposta nº 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(mocks.deleteSurveyResponse).toHaveBeenCalledWith(7));
  });

  it("os endereços do formulário e da correção levam aos resultados", () => {
    for (const path of [`/marketing/pesquisas/${KEY}`, `/marketing/pesquisas/${KEY}/respostas/7`]) {
      expect(open(path).history?.at(-1)).toBe(`/marketing/pesquisas/${KEY}/resultados`);
      cleanup();
    }
  });

  it("a da rua continua com o Editar e sem link nem lista de exclusão", () => {
    mocks.useGetSurveyResults.mockReturnValue(query(results(false)));
    open("/marketing/pesquisas/natal-2026/resultados");
    expect(screen.getByRole("link", { name: "Editar a resposta nº 1" })).toBeTruthy();
    expect(screen.queryByText("uaus.com.br/pesquisa")).toBeNull();
    expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
  });

  it("na lista, a online abre os resultados e a da rua, o formulário", () => {
    const summary: SurveySummaryDto = {
      key: KEY,
      title: "Grupo do WhatsApp",
      isOpen: true,
      isPublic: true,
      totalResponses: 0,
      todayResponses: 0,
    };
    render(
      <>
        <SurveyListCard survey={summary} />
        <SurveyListCard survey={{ ...summary, key: "natal-2026", title: "Cupom", isPublic: false }} />
      </>,
    );
    expect(screen.getByRole("link", { name: /Grupo/ }).getAttribute("href")).toBe(
      `/marketing/pesquisas/${KEY}/resultados`,
    );
    expect(screen.getByRole("link", { name: /Cupom/ }).getAttribute("href")).toBe(
      "/marketing/pesquisas/natal-2026",
    );
  });
});
