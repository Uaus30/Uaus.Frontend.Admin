import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type PublicSurveyResponseDto } from "@workspace/api-client-react";
import { groupSurvey } from "@/features/survey/lib/__tests__/survey-fixture";
import { ADVANCE_DELAY_MS } from "@/features/survey/hooks/useSurveyWizard";
import { readDeviceToken, saveDeviceToken } from "@/features/survey/lib/device-token";
import SurveyPage from "../survey";

/**
 * A pesquisa do grupo pela tela: uma pergunta por vez, a próxima conforme a
 * resposta, um preenchimento por aparelho e a mudança enquanto estiver aberta.
 */

const mocks = vi.hoisted(() => ({
  useGetPublicSurvey: vi.fn(),
  useGetPublicSurveyResponse: vi.fn(),
  savePublicSurveyResponse: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetPublicSurvey: mocks.useGetPublicSurvey,
  useGetPublicSurveyResponse: mocks.useGetPublicSurveyResponse,
  savePublicSurveyResponse: mocks.savePublicSurveyResponse,
}));

const TOKEN = "0f8fad5b-d9cb-469f-a165-70867728950e";
const query = (data: unknown, extra = {}) => ({
  data,
  isPending: data === undefined,
  isError: false,
  refetch: vi.fn(),
  ...extra,
});

const SAVED: PublicSurveyResponseDto = {
  answers: [
    { questionKey: "purchase_frequency", optionKey: "monthly" },
    { questionKey: "visit_reason", optionKey: "novelty" },
    { questionKey: "improvement", textValue: "Mais vitrine" },
  ],
};

function open() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SurveyPage />
    </QueryClientProvider>,
  );
}

/** Toca na opção e espera a próxima pergunta entrar. */
function pick(name: string) {
  fireEvent.click(screen.getByRole("radio", { name }));
  act(() => void vi.advanceTimersByTime(ADVANCE_DELAY_MS));
}

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));

describe("SurveyPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    mocks.useGetPublicSurvey.mockReturnValue(query(groupSurvey));
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(undefined));
    mocks.savePublicSurveyResponse.mockResolvedValue({ answers: [] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("quem nunca foi não recebe pergunta de sugestão, e o envio guarda o código do aparelho", async () => {
    open();
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
    pick("Nunca fui na loja");
    expect(title()).toBe("O que falta para a sua primeira visita?");
    pick("Falta tempo");
    expect(title()).toBe("Para terminar: você é...");
    press("Enviar");
    await flush();

    const token = readDeviceToken(groupSurvey.key);
    expect(token).not.toBeNull();
    expect(mocks.savePublicSurveyResponse).toHaveBeenCalledWith(groupSurvey.key, {
      responseToken: token,
      answers: [
        { questionKey: "purchase_frequency", optionKeys: ["never"], text: null },
        { questionKey: "why_not_yet", optionKeys: ["no_time"], text: null },
      ],
    });
    expect(title()).toBe("Muito obrigado!");
    expect(screen.getByTestId("confetti")).toBeTruthy();
  });

  it("cliente dá sugestão; Outro abre o texto e espera o Continuar", async () => {
    open();
    pick("Uma vez por mês");
    pick("Outro motivo");
    expect(title()).toBe("O que mais te leva até a loja?");
    fireEvent.change(screen.getByLabelText("Outro motivo: qual?"), { target: { value: "Fica perto" } });
    press("Continuar");
    expect(title()).toBe("Se você pudesse mudar uma coisa na loja, o que seria?");
    press("Pular");
    pick("Mulher");
    press("Enviar");
    await flush();
    expect(mocks.savePublicSurveyResponse.mock.calls[0][1].answers).toEqual([
      { questionKey: "purchase_frequency", optionKeys: ["monthly"], text: null },
      { questionKey: "visit_reason", optionKeys: ["other"], text: "Fica perto" },
      { questionKey: "gender", optionKeys: ["female"], text: null },
    ]);
  });

  it("voltar e tocar na mesma resposta segue em frente; trocar muda o caminho", () => {
    open();
    pick("Uma vez por mês");
    press("Voltar");
    pick("Uma vez por mês");
    expect(title()).toBe("O que mais te leva até a loja?");
    press("Voltar");
    pick("Nunca fui na loja");
    expect(title()).toBe("O que falta para a sua primeira visita?");
  });

  it("quem volta ao link não responde de novo: muda a própria resposta, com o mesmo código", async () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(SAVED));
    open();
    expect(mocks.useGetPublicSurveyResponse).toHaveBeenCalledWith(groupSurvey.key, TOKEN);
    expect(title()).toBe("Você já respondeu. Obrigado!");

    press("Mudar minhas respostas");
    expect(screen.getByRole("radio", { name: "Uma vez por mês" }).getAttribute("aria-checked")).toBe("true");
    press("Continuar");
    press("Continuar");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("Mais vitrine");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Mais luz" } });
    press("Continuar");
    press("Enviar");
    await flush();

    const payload = mocks.savePublicSurveyResponse.mock.calls[0][1];
    expect(payload.responseToken).toBe(TOKEN);
    expect(payload.answers.at(-1)).toEqual({ questionKey: "improvement", optionKeys: [], text: "Mais luz" });
    expect(title()).toBe("Respostas atualizadas!");
  });

  it("resposta excluída no admin: começa do zero, com código novo", async () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(null));
    open();
    pick("Nunca fui na loja");
    pick("Falta tempo");
    press("Enviar");
    await flush();
    expect(mocks.savePublicSurveyResponse.mock.calls[0][1].responseToken).not.toBe(TOKEN);
  });

  it("a internet caiu: as respostas ficam, e a nova tentativa usa o mesmo código", async () => {
    mocks.savePublicSurveyResponse.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    open();
    pick("Nunca fui na loja");
    pick("Falta tempo");
    press("Enviar");
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("Confira a internet");

    press("Enviar");
    await flush();
    const [first, second] = mocks.savePublicSurveyResponse.mock.calls;
    expect(second[1]).toEqual(first[1]);
    expect(title()).toBe("Muito obrigado!");
  });

  it("recusa do servidor mostra a mensagem dele", async () => {
    mocks.savePublicSurveyResponse.mockRejectedValueOnce(
      new ApiError("A pesquisa está encerrada e não aceita respostas novas.", 400, null),
    );
    open();
    pick("Nunca fui na loja");
    pick("Falta tempo");
    press("Enviar");
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("encerrada");
  });

  it("encerrada não deixa responder nem mudar", () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    mocks.useGetPublicSurvey.mockReturnValue(query({ ...groupSurvey, isOpen: false }));
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(SAVED));
    open();
    expect(title()).toBe("A pesquisa já foi encerrada");
    expect(screen.queryByRole("button", { name: "Mudar minhas respostas" })).toBeNull();
  });

  it("espera a resposta anterior, mesmo com a consulta em pausa (página escondida)", () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(undefined, { fetchStatus: "paused" }));
    open();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("não abre formulário em branco quando a resposta anterior não carregou", () => {
    saveDeviceToken(groupSurvey.key, TOKEN);
    mocks.useGetPublicSurveyResponse.mockReturnValue(query(undefined, { isError: true }));
    open();
    expect(title()).toBe("Não conseguimos abrir a pesquisa");
  });
});
