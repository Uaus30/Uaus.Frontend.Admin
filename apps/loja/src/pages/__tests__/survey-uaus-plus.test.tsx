import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import type { PublicSurveyDto, PublicSurveyResponseDto } from "@workspace/api-client-react";
import { ADVANCE_DELAY_MS } from "@/features/survey/hooks/useSurveyWizard";
import { groupSurvey, uausPlusSurvey } from "@/features/survey/lib/__tests__/survey-fixture";
import { saveDeviceToken } from "@/features/survey/lib/device-token";
import SurveyPage from "../survey";

/**
 * A da Uaus+, continuação da do grupo (17/12/2026): o convite, as respostas
 * aproveitadas, o recado com o coração e cada endereço com a própria pesquisa.
 */

const mocks = vi.hoisted(() => ({
  useGetPublicSurvey: vi.fn(),
  useGetPublicSurveyResponse: vi.fn(),
  savePublicSurveyResponse: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  ...mocks,
}));

const GROUP_TOKEN = "0f8fad5b-d9cb-469f-a165-70867728950e";
const PLUS_TOKEN = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
const FOLLOW_UP = {
  surveyKey: "uaus-mais",
  invite: "Quer contar mais?",
  buttonLabel: "Opinar sobre a Uaus+",
};

const GROUP_ANSWERS: PublicSurveyResponseDto = {
  answers: [
    { questionKey: "purchase_frequency", optionKey: "monthly" },
    { questionKey: "visit_reason", optionKey: "novelty" },
    { questionKey: "gender", optionKey: "female" },
  ],
};

const query = (data: unknown, extra = {}) => ({
  data,
  isPending: data === undefined,
  isError: false,
  refetch: vi.fn(),
  ...extra,
});

let group: PublicSurveyDto;
let plus: PublicSurveyDto;
let responses: Record<string, unknown>;

function open(path: string) {
  const location = memoryLocation({ path, record: true });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Router hook={location.hook}>
        <Route path="/pesquisa/:key?">
          <SurveyPage />
        </Route>
      </Router>
    </QueryClientProvider>,
  );
  return location;
}

function pick(name: string) {
  fireEvent.click(screen.getByRole("radio", { name }));
  act(() => void vi.advanceTimersByTime(ADVANCE_DELAY_MS));
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const flush = () => act(async () => void (await vi.advanceTimersByTimeAsync(0)));
const sentAnswers = () =>
  Object.fromEntries(
    mocks.savePublicSurveyResponse.mock.calls
      .at(-1)![1]
      .answers.map((a: { questionKey: string; optionKeys: string[] }) => [a.questionKey, a.optionKeys]),
  );

describe("pesquisa da Uaus+", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    group = { ...groupSurvey, followUp: FOLLOW_UP };
    plus = uausPlusSurvey;
    responses = {};
    mocks.useGetPublicSurvey.mockImplementation((key?: string) => query(key === plus.key ? plus : group));
    mocks.useGetPublicSurveyResponse.mockImplementation((key: string, token: string | null) =>
      token ? (responses[key] ?? query(null)) : query(undefined),
    );
    mocks.savePublicSurveyResponse.mockResolvedValue({ answers: [] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("aproveita frequência e gênero da do grupo: envia sem perguntar", async () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    open("/pesquisa/uaus-mais");

    pick("Amei");
    expect(title()).toBe("A Máximo 30 continua como sempre.");
    expect(screen.getByTestId("notice-heart")).toBeTruthy();
    press("Continuar");
    fireEvent.click(screen.getByRole("checkbox", { name: "Panelas e cozinha" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Ferramentas" }));
    press("Enviar");
    await flush();

    expect(mocks.savePublicSurveyResponse.mock.calls[0][0]).toBe("uaus-mais");
    expect(mocks.savePublicSurveyResponse.mock.calls[0][1].responseToken).not.toBe(GROUP_TOKEN);
    expect(sentAnswers()).toEqual({
      opinion: ["loved"],
      wanted_products: ["kitchen", "tools"],
      purchase_frequency: ["monthly"],
      gender: ["female"],
    });
    expect(title()).toBe("Muito obrigado!");
    expect(screen.queryByRole("link", { name: "Opinar sobre a Uaus+" })).toBeNull();
  });

  it("quem não gostou vê o recado e envia dali, porque não sobra pergunta", async () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    open("/pesquisa/uaus-mais");

    pick("Não gostei");
    expect(title()).toBe("A Máximo 30 continua como sempre.");
    press("Voltar");
    expect(title()).toBe("O que você achou da chegada da Uaus+?");
    press("Enviar");
    expect(title()).toBe("A Máximo 30 continua como sempre.");
    expect(mocks.savePublicSurveyResponse).not.toHaveBeenCalled();
    press("Enviar");
    await flush();
    expect(sentAnswers()).toEqual({
      opinion: ["disliked"],
      purchase_frequency: ["monthly"],
      gender: ["female"],
    });
  });

  it("gênero pulado na do grupo não é perguntado de novo", () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query({ answers: GROUP_ANSWERS.answers.slice(0, 2) });
    open("/pesquisa/uaus-mais");
    pick("Não gostei");
    expect(screen.getByRole("button", { name: "Enviar" })).toBeTruthy();
  });

  it.each([
    ["link direto, sem a do grupo", null],
    ["a do grupo não carregou", query(undefined, { isError: true })],
  ])("%s: pergunta frequência e gênero no fim", (_name, source) => {
    if (source) {
      saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
      responses[groupSurvey.key] = source;
    }
    open("/pesquisa/uaus-mais");
    pick("Não gostei");
    press("Continuar");
    expect(title()).toBe("Com que frequência você compra na Máximo 30?");
    pick("Nunca fui na loja");
    expect(title()).toBe("Para terminar: você é...");
  });

  it("espera a resposta da do grupo antes de abrir, para não perguntar à toa", () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(undefined);
    open("/pesquisa/uaus-mais");
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("cada endereço muda só a própria pesquisa", async () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    saveDeviceToken("uaus-mais", PLUS_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    responses["uaus-mais"] = query({
      answers: [
        { questionKey: "opinion", optionKey: "loved" },
        { questionKey: "purchase_frequency", optionKey: "never" },
      ],
    });

    open("/pesquisa/uaus-mais");
    expect(title()).toBe("Você já respondeu. Obrigado!");
    press("Mudar minhas respostas");
    expect(title()).toBe("O que você achou da chegada da Uaus+?");
    pick("Não gostei");
    press("Enviar");
    await flush();
    expect(mocks.savePublicSurveyResponse.mock.calls[0][0]).toBe("uaus-mais");
    expect(mocks.savePublicSurveyResponse.mock.calls[0][1].responseToken).toBe(PLUS_TOKEN);
    // A frequência corrigida na do grupo vale sobre a cópia antiga.
    expect(sentAnswers().purchase_frequency).toEqual(["monthly"]);
    cleanup();

    open("/pesquisa");
    press("Mudar minhas respostas");
    expect(title()).toBe("Com que frequência você compra na Máximo 30?");
  });

  it("o botão da tela final da do grupo leva à da Uaus+", () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    const location = open("/pesquisa");
    fireEvent.click(screen.getByRole("link", { name: "Opinar sobre a Uaus+" }));
    expect(location.history?.at(-1)).toBe("/pesquisa/uaus-mais");
    expect(title()).toBe("O que você achou da chegada da Uaus+?");
  });

  it("do grupo encerrada: sem Mudar, com o convite enquanto a Uaus+ estiver aberta", () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    group = { ...group, isOpen: false };
    open("/pesquisa");
    expect(title()).toBe("A pesquisa já foi encerrada");
    expect(screen.queryByRole("button", { name: "Mudar minhas respostas" })).toBeNull();
    expect(screen.getByRole("link", { name: "Opinar sobre a Uaus+" })).toBeTruthy();
  });

  it("Uaus+ encerrada: o convite não vem, e o link direto diz que acabou", () => {
    saveDeviceToken(groupSurvey.key, GROUP_TOKEN);
    responses[groupSurvey.key] = query(GROUP_ANSWERS);
    group = groupSurvey;
    plus = { ...uausPlusSurvey, isOpen: false };
    open("/pesquisa");
    expect(screen.queryByRole("link", { name: "Opinar sobre a Uaus+" })).toBeNull();
    expect(screen.getByRole("button", { name: "Mudar minhas respostas" })).toBeTruthy();
    cleanup();

    open("/pesquisa/uaus-mais");
    expect(title()).toBe("A pesquisa já foi encerrada");
    expect(screen.queryByRole("radio")).toBeNull();
  });
});
