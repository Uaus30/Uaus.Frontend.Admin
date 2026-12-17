import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groupSurvey } from "@/features/survey/lib/__tests__/survey-fixture";
import { readDeviceToken, saveDeviceToken } from "@/features/survey/lib/device-token";
import SurveyPage from "../survey";

/**
 * Sem sinal, com as consultas de verdade (17/12/2026). O React Query PAUSA em vez
 * de falhar quando o navegador avisa que está offline: pausada, a consulta não
 * está "carregando" nem "com erro", e a tela abria um formulário em branco para
 * quem já tinha respondido; o envio ficava em "Enviando..." para sempre.
 */

const TOKEN = "0f8fad5b-d9cb-469f-a165-70867728950e";
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

describe("pesquisa sem sinal", () => {
  const fetchOriginal = globalThis.fetch;
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
    onlineManager.setOnline(true);
    globalThis.fetch = fetchOriginal;
    fetchMock.mockReset();
    localStorage.clear();
  });

  function open() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SurveyPage />
      </QueryClientProvider>,
    );
  }

  it("caiu antes de abrir: oferece tentar de novo, e não diz que a pesquisa não existe", async () => {
    onlineManager.setOnline(false);
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    open();
    await screen.findByText("Não conseguimos abrir a pesquisa");
    expect(screen.queryByText("Nenhuma pesquisa no momento")).toBeNull();
  });

  it("caiu antes de chegar a resposta anterior: não abre formulário em branco", async () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    fetchMock.mockImplementation((url) => {
      if (String(url).endsWith("/response")) return Promise.reject(new TypeError("Failed to fetch"));
      onlineManager.setOnline(false);
      return Promise.resolve(json(groupSurvey));
    });
    open();
    await screen.findByText("Não conseguimos abrir a pesquisa");
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("caiu na hora de enviar: avisa e guarda o código para a nova tentativa", async () => {
    fetchMock.mockImplementation((_url, init) =>
      init?.method === "PUT"
        ? Promise.reject(new TypeError("Failed to fetch"))
        : Promise.resolve(json(groupSurvey)),
    );
    open();
    fireEvent.click(await screen.findByRole("radio", { name: "Nunca fui na loja" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Falta tempo" }));
    await screen.findByText("Para terminar: você é...");

    onlineManager.setOnline(false);
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Confira a internet"));
    expect(readDeviceToken(groupSurvey.key)).not.toBeNull();
  });
});
