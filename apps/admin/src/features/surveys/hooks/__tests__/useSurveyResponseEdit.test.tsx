import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CUSTOMER_GENDER,
  OBSERVED_AGE_RANGE,
  getGetSurveyResponsesQueryKey,
  getGetSurveyResultsQueryKey,
  getGetSurveysQueryKey,
  type SurveyResponseDto,
  type UpdateSurveyResponsePayload,
} from "@workspace/api-client-react";
import { natalSurvey } from "../../lib/__tests__/survey-fixture";
import { questionAnchor } from "../../lib/survey-rules";

const mocks = vi.hoisted(() => ({
  updateSurveyResponse: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  updateSurveyResponse: mocks.updateSurveyResponse,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useSurveyResponseEdit } = await import("../useSurveyResponseEdit");

/** Um cliente que disse "várias vezes"; na correção, ele nunca tinha entrado. */
const stored: SurveyResponseDto = {
  id: 41,
  surveyKey: "natal-2026",
  number: 12,
  answeredAt: "2026-12-12T09:30:00",
  observedGender: "Female",
  observedAgeRange: "From18To34",
  answers: [
    {
      questionKey: "bought_before",
      optionKey: "many_times",
      questionLabel: "Q1",
      optionLabel: "Sim, várias vezes",
    },
    { questionKey: "wanted_products", optionKey: "toys", questionLabel: "Q4", optionLabel: "Brinquedos" },
    {
      questionKey: "finds_what_wants",
      optionKey: "usually",
      questionLabel: "Q5",
      optionLabel: "Sim, quase sempre",
    },
  ],
};

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const onSaved = vi.fn();
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useSurveyResponseEdit(natalSurvey, stored, { onSaved }), { wrapper });
  return { ...hook, invalidate, onSaved };
}

const sentPayload = (): UpdateSurveyResponsePayload => mocks.updateSurveyResponse.mock.calls[0][1];

describe("useSurveyResponseEdit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateSurveyResponse.mockResolvedValue({ ...stored, number: 12 });
  });

  it("abre com a entrevista gravada já marcada", () => {
    const { result } = setup();

    expect(result.current.draft.answers.bought_before.optionKeys).toEqual(["many_times"]);
    expect(result.current.draft.gender).toBe(CUSTOMER_GENDER.Female);
    expect(result.current.questions.map((q) => q.key)).toContain("finds_what_wants");
  });

  it("salva a entrevista inteira de novo, só com o que está à vista depois da correção", async () => {
    const { result, invalidate, onSaved } = setup();

    act(() => result.current.toggle("bought_before", "never"));
    act(() => result.current.toggle("knows_store", "never_heard"));
    act(() => result.current.setAgeRange(OBSERVED_AGE_RANGE.From60));
    act(() => {
      expect(result.current.submit()).toEqual({ ok: true });
    });

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(mocks.updateSurveyResponse).toHaveBeenCalledWith(41, expect.anything());

    // A variedade só vale para quem entrou: some do envio junto com o "várias vezes".
    expect(sentPayload().answers.map((answer) => answer.questionKey)).toEqual([
      "bought_before",
      "knows_store",
      "wanted_products",
    ]);
    expect(sentPayload().observedAgeRange).toBe(OBSERVED_AGE_RANGE.From60);
    expect(sentPayload()).not.toHaveProperty("clientRequestId");

    // Contadores, lista das últimas e gráficos: a correção mexe nos três.
    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        getGetSurveysQueryKey(),
        getGetSurveyResponsesQueryKey(),
        getGetSurveyResultsQueryKey(),
      ]),
    );
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Resposta nº 12 corrigida." }));
  });

  it("faltando resposta, não envia e devolve a pergunta para rolar", () => {
    const { result } = setup();

    act(() => result.current.toggle("bought_before", "never"));
    let attempt: ReturnType<typeof result.current.submit> | undefined;
    act(() => {
      attempt = result.current.submit();
    });

    expect(attempt).toEqual({ ok: false, firstGap: questionAnchor("knows_store") });
    expect(result.current.showGaps).toBe(true);
    expect(mocks.updateSurveyResponse).not.toHaveBeenCalled();
  });

  it("erro da API mantém o formulário preenchido e não volta aos resultados", async () => {
    mocks.updateSurveyResponse.mockRejectedValue(new Error("Pesquisa encerrada"));
    const { result, onSaved } = setup();

    act(() => {
      result.current.submit();
    });

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })),
    );
    expect(onSaved).not.toHaveBeenCalled();
    expect(result.current.draft.answers.bought_before.optionKeys).toEqual(["many_times"]);
  });
});
