import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CUSTOMER_GENDER,
  OBSERVED_AGE_RANGE,
  getGetSurveyResponsesQueryKey,
  getGetSurveysQueryKey,
  type SaveSurveyResponsePayload,
  type SurveyResponseDto,
} from "@workspace/api-client-react";
import { natalSurvey } from "../../lib/__tests__/survey-fixture";
import { PROFILE_ANCHOR, questionAnchor } from "../../lib/survey-rules";

const mocks = vi.hoisted(() => ({
  useGetSurvey: vi.fn(),
  useGetSurveyResponses: vi.fn(),
  createSurveyResponse: vi.fn(),
  deleteSurveyResponse: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetSurvey: mocks.useGetSurvey,
  useGetSurveyResponses: mocks.useGetSurveyResponses,
  createSurveyResponse: mocks.createSurveyResponse,
  deleteSurveyResponse: mocks.deleteSurveyResponse,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useSurveyForm } = await import("../useSurveyForm");

const saved: SurveyResponseDto = {
  id: 40,
  surveyKey: "natal-2026",
  number: 12,
  answeredAt: "2026-12-12T09:30:00",
  observedGender: "Female",
  observedAgeRange: "From18To34",
  answers: [],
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
  const hook = renderHook(() => useSurveyForm("natal-2026", { onSaved }), { wrapper });
  return { ...hook, invalidate, onSaved };
}

/** Preenche uma entrevista completa de cliente, como os toques na tela. */
function fillCustomer(result: ReturnType<typeof setup>["result"]) {
  act(() => result.current.toggle("bought_before", "many_times"));
  act(() => result.current.toggle("wanted_products", "toys"));
  act(() => result.current.toggle("finds_what_wants", "usually"));
  act(() => result.current.setGender(CUSTOMER_GENDER.Female));
  act(() => result.current.setAgeRange(OBSERVED_AGE_RANGE.From18To34));
}

const sentPayload = (call: number): SaveSurveyResponsePayload =>
  mocks.createSurveyResponse.mock.calls[call][1];

describe("useSurveyForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetSurvey.mockReturnValue({
      data: natalSurvey,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    mocks.useGetSurveyResponses.mockReturnValue({
      data: { data: [saved], page: 1, limit: 5, total: 1, totalPages: 1 },
      isLoading: false,
    });
    mocks.createSurveyResponse.mockResolvedValue(saved);
    mocks.deleteSurveyResponse.mockResolvedValue(undefined);
  });

  it("pede a definição e as últimas cinco respostas da pesquisa da rota", () => {
    setup();
    expect(mocks.useGetSurvey).toHaveBeenCalledWith("natal-2026");
    expect(mocks.useGetSurveyResponses).toHaveBeenCalledWith("natal-2026", { page: 1, limit: 5 });
  });

  it("em branco, o Salvar não envia, marca o que falta e aponta a primeira pergunta", () => {
    const { result } = setup();
    expect(result.current.showGaps).toBe(false);

    let attempt: ReturnType<typeof result.current.submit> | undefined;
    act(() => {
      attempt = result.current.submit();
    });

    expect(attempt).toEqual({ ok: false, firstGap: questionAnchor("bought_before") });
    expect(result.current.showGaps).toBe(true);
    expect(mocks.createSurveyResponse).not.toHaveBeenCalled();
  });

  it("só o perfil faltando aponta para o bloco do perfil", () => {
    const { result } = setup();
    act(() => result.current.toggle("bought_before", "many_times"));
    act(() => result.current.toggle("wanted_products", "toys"));
    act(() => result.current.toggle("finds_what_wants", "usually"));

    let attempt: ReturnType<typeof result.current.submit> | undefined;
    act(() => {
      attempt = result.current.submit();
    });

    expect(attempt).toEqual({ ok: false, firstGap: PROFILE_ANCHOR });
    expect(result.current.gaps).toEqual({ questionKeys: [], gender: true, ageRange: true });
  });

  it("completa, grava, limpa o formulário, troca a chave e atualiza contadores e lista", async () => {
    const { result, invalidate, onSaved } = setup();
    fillCustomer(result);
    act(() => void result.current.submit());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Resposta nº 12 salva." })),
    );

    expect(mocks.createSurveyResponse).toHaveBeenCalledWith("natal-2026", expect.anything());
    const payload = sentPayload(0);
    expect(payload.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(payload.answers.map((a) => a.questionKey)).toEqual([
      "bought_before",
      "wanted_products",
      "finds_what_wants",
    ]);
    expect(payload.observedGender).toBe(CUSTOMER_GENDER.Female);

    expect(result.current.draft.answers).toEqual({});
    expect(result.current.draft.gender).toBeNull();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetSurveysQueryKey() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetSurveyResponsesQueryKey() });

    fillCustomer(result);
    act(() => void result.current.submit());
    await waitFor(() => expect(mocks.createSurveyResponse).toHaveBeenCalledTimes(2));
    expect(sentPayload(1).clientRequestId).not.toBe(payload.clientRequestId);
  });

  it("gravou, libera o formulário na hora, sem esperar os contadores recarregarem (4G lento)", async () => {
    const { result, invalidate } = setup();
    // A recarga dos contadores e da lista não volta nunca: o 4G da rua.
    invalidate.mockImplementation(() => new Promise<void>(() => {}));
    fillCustomer(result);
    act(() => void result.current.submit());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Resposta nº 12 salva." })),
    );
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(invalidate).toHaveBeenCalled();
  });

  it("falhou o envio: o formulário continua preenchido e o reenvio usa a MESMA chave", async () => {
    mocks.createSurveyResponse.mockRejectedValueOnce(new Error("Failed to fetch"));
    const { result, onSaved } = setup();
    fillCustomer(result);

    act(() => void result.current.submit());
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "A resposta não foi salva" }),
      ),
    );
    expect(result.current.draft.answers.bought_before.optionKeys).toEqual(["many_times"]);
    expect(onSaved).not.toHaveBeenCalled();

    act(() => void result.current.submit());
    await waitFor(() => expect(mocks.createSurveyResponse).toHaveBeenCalledTimes(2));
    expect(sentPayload(1).clientRequestId).toBe(sentPayload(0).clientRequestId);
  });

  it("limpar no meio troca a chave: a próxima entrevista não pode virar a anterior", async () => {
    mocks.createSurveyResponse.mockRejectedValueOnce(new Error("timeout"));
    const { result } = setup();
    fillCustomer(result);
    act(() => void result.current.submit());
    await waitFor(() => expect(mocks.createSurveyResponse).toHaveBeenCalledTimes(1));

    act(() => result.current.clear());
    expect(result.current.draft.answers).toEqual({});
    expect(result.current.showGaps).toBe(false);

    fillCustomer(result);
    act(() => void result.current.submit());
    await waitFor(() => expect(mocks.createSurveyResponse).toHaveBeenCalledTimes(2));
    expect(sentPayload(1).clientRequestId).not.toBe(sentPayload(0).clientRequestId);
  });

  it("texto do 'Outro' entra no rascunho e vai no envio", async () => {
    const { result } = setup();
    fillCustomer(result);
    act(() => result.current.toggle("wanted_products", "other"));
    act(() => result.current.setText("wanted_products", " Panelas "));
    act(() => void result.current.submit());

    await waitFor(() => expect(mocks.createSurveyResponse).toHaveBeenCalled());
    expect(sentPayload(0).answers.find((a) => a.questionKey === "wanted_products")).toEqual({
      questionKey: "wanted_products",
      optionKeys: ["toys", "other"],
      text: "Panelas",
    });
  });

  it("exclui a resposta escolhida e avisa com o número dela", async () => {
    const { result, invalidate } = setup();
    expect(result.current.recent).toEqual([saved]);

    await act(() => result.current.deleteResponse(saved));

    expect(mocks.deleteSurveyResponse).toHaveBeenCalledWith(40);
    expect(mocks.toast).toHaveBeenCalledWith({ title: "Resposta nº 12 excluída." });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetSurveysQueryKey() });
  });
});
