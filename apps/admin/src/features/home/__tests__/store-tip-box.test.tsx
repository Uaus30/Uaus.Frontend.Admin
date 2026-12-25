import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render as renderBare, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStoreTipsQueryKey, type StoreTipDto, type StoreTipsDto } from "@workspace/api-client-react";
import { Toaster } from "@workspace/ui";
import { clearScreenState } from "@/lib/screen-state";
import HomePage from "@/pages/home";
import { StoreTipBox } from "../components/StoreTipBox";
import { THANKS_MS } from "../hooks/useStoreTipAnswer";
import { TIP_INTERVAL_MS } from "../hooks/useTipRotation";

/**
 * A caixa "Sugestão inteligente" do Início (23/12/2026). O que se trava é o que um
 * carrossel costuma errar — trocar no meio da leitura, esconder só dos olhos — e a
 * promessa da tela: os botões não dependem dela.
 */

const useGetStoreTips = vi.fn();
const registerStoreTipEvent = vi.fn();
const undoStoreTipEvent = vi.fn();

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStoreTips: (...args: unknown[]) => useGetStoreTips(...args),
  registerStoreTipEvent: (...args: unknown[]) => registerStoreTipEvent(...args),
  undoStoreTipEvent: (...args: unknown[]) => undoStoreTipEvent(...args),
}));

let queryClient: QueryClient;

const render = (ui: ReactElement) =>
  renderBare(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);

const toggle = () => screen.getByRole("button", { name: "Sugestão inteligente" });

/** A caixa nasce recolhida: quase todo teste começa abrindo. */
function renderOpen(ui: ReactElement) {
  const rendered = render(ui);
  if (toggle().getAttribute("aria-expanded") === "false") fireEvent.click(toggle());
  return rendered;
}

const refetch = vi.fn();

const tip = (id: number, over: Partial<StoreTipDto> = {}): StoreTipDto => ({
  kind: "Advertise",
  product: { productGroupId: id, name: `PRODUTO ${id}`, imageUrl: `/img/${id}.jpg` },
  stock: 10,
  salesCount: 3,
  marginPercentage: 50,
  ...over,
});

function givenTips(items: StoreTipDto[]) {
  useGetStoreTips.mockReturnValue({
    data: { generatedAt: "2026-12-23T10:00:00", salesWindowDays: 90, recentWindowDays: 30, items },
    isPending: false,
    isError: false,
    isFetching: false,
    refetch,
  });
}

/** O produto da ideia visível: `getByRole` ignora o que está `aria-hidden`. */
const shown = () => screen.getByRole("link", { name: /^PRODUTO/ }).textContent;
const tick = (ms = TIP_INTERVAL_MS) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  queryClient = new QueryClient();
  clearScreenState();
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useGetStoreTips.mockReset();
  refetch.mockReset();
  registerStoreTipEvent.mockReset();
  undoStoreTipEvent.mockReset();
});

describe("StoreTipBox", () => {
  it("nasce recolhida numa linha, com a lâmpada pulsando, e não busca nada", () => {
    givenTips([tip(1), tip(2)]);
    const { container } = render(<StoreTipBox />);

    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector(".animate-tip-lamp")).toBeTruthy();
    expect(container.querySelector(".animate-tip-lamp-glow")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button", { name: "Próxima sugestão" })).toBeNull();
    expect(useGetStoreTips).toHaveBeenLastCalledWith({ query: expect.objectContaining({ enabled: false }) });
  });

  it("o toque abre, a lâmpada para, e outro toque recolhe", () => {
    givenTips([tip(1), tip(2)]);
    const { container } = render(<StoreTipBox />);

    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(shown()).toBe("PRODUTO 1");
    expect(container.querySelector(".animate-tip-lamp")).toBeNull();
    expect(useGetStoreTips).toHaveBeenLastCalledWith({ query: expect.objectContaining({ enabled: true }) });

    fireEvent.click(toggle());
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("quem volta para o Início a encontra aberta, como deixou", () => {
    givenTips([tip(1)]);
    renderOpen(<StoreTipBox />);
    cleanup();
    render(<StoreTipBox />);

    expect(toggle().getAttribute("aria-expanded")).toBe("true");
  });

  it("recolhida, o tempo não passa: reabre na mesma sugestão", () => {
    givenTips([tip(1), tip(2)]);
    renderOpen(<StoreTipBox />);

    fireEvent.click(toggle());
    tick(TIP_INTERVAL_MS);
    fireEvent.click(toggle());

    expect(shown()).toBe("PRODUTO 1");
  });

  it("mostra uma ideia por vez, com o produto e a ação como links", () => {
    givenTips([tip(1), tip(2)]);
    renderOpen(<StoreTipBox />);

    expect(screen.getByRole("link", { name: "PRODUTO 1" }).getAttribute("href")).toBe("/produtos/1/detalhes");
    expect(screen.getAllByRole("link", { name: "Ver produto" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "PRODUTO 2" })).toBeNull();
  });

  it("só baixa a foto da ideia da vez", () => {
    givenTips([tip(1), tip(2)]);
    const { container } = renderOpen(<StoreTipBox />);

    expect([...container.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      expect.stringContaining("/img/1.jpg"),
    ]);
  });

  it("começa numa ideia sorteada, e o sorteio mais alto ainda cai na lista", () => {
    vi.mocked(Math.random).mockReturnValue(0.999);
    givenTips([tip(1), tip(2), tip(3)]);
    renderOpen(<StoreTipBox />);

    expect(shown()).toBe("PRODUTO 3");
  });

  it("troca sozinha, e dá a volta", () => {
    givenTips([tip(1), tip(2)]);
    renderOpen(<StoreTipBox />);

    tick();
    expect(shown()).toBe("PRODUTO 2");
    tick();
    expect(shown()).toBe("PRODUTO 1");
  });

  it("espera enquanto o mouse ou o foco estão nela", () => {
    givenTips([tip(1), tip(2)]);
    renderOpen(<StoreTipBox />);
    const box = screen.getByRole("link", { name: "Ver produto" }).closest("[aria-live]")!;

    // O foco que ficou no próprio botão de abrir não segura a troca.
    fireEvent.focus(toggle());
    tick();
    expect(shown()).toBe("PRODUTO 2");
    tick();

    fireEvent.mouseEnter(box);
    tick(TIP_INTERVAL_MS * 3);
    expect(shown()).toBe("PRODUTO 1");

    fireEvent.mouseLeave(box);
    fireEvent.focus(screen.getByRole("link", { name: "Ver produto" }));
    tick(TIP_INTERVAL_MS * 3);
    expect(shown()).toBe("PRODUTO 1");

    fireEvent.blur(screen.getByRole("link", { name: "Ver produto" }));
    tick();
    expect(shown()).toBe("PRODUTO 2");
  });

  it("depois de escolher à mão, não troca mais sozinha", () => {
    givenTips([tip(1), tip(2), tip(3)]);
    renderOpen(<StoreTipBox />);

    fireEvent.click(screen.getByRole("button", { name: "Sugestão anterior" }));
    expect(shown()).toBe("PRODUTO 3");
    fireEvent.click(screen.getByRole("button", { name: "Próxima sugestão" }));
    fireEvent.click(screen.getByRole("button", { name: "Próxima sugestão" }));
    expect(shown()).toBe("PRODUTO 2");

    tick(TIP_INTERVAL_MS * 5);
    expect(shown()).toBe("PRODUTO 2");
  });

  it("não troca sozinha para quem pediu menos movimento, nem com a aba oculta", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    givenTips([tip(1), tip(2)]);
    renderOpen(<StoreTipBox />);
    tick(TIP_INTERVAL_MS * 2);
    expect(shown()).toBe("PRODUTO 1");
    cleanup();

    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    renderOpen(<StoreTipBox />);
    tick(TIP_INTERVAL_MS * 2);
    expect(shown()).toBe("PRODUTO 1");

    hidden.mockReturnValue(false);
    tick();
    expect(shown()).toBe("PRODUTO 2");
  });

  it("com uma ideia só, não há o que trocar", () => {
    givenTips([tip(1)]);
    renderOpen(<StoreTipBox />);

    expect(screen.queryByRole("button", { name: "Próxima sugestão" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sugestão anterior" })).toBeNull();
  });

  it("carregando, sem ideia e sem rede ficam na mesma caixa", () => {
    useGetStoreTips.mockReturnValue({ isPending: true, isError: false, isFetching: true, refetch });
    renderOpen(<StoreTipBox />);
    expect(screen.getByText("Buscando sugestões para a loja…")).toBeTruthy();
    cleanup();

    givenTips([]);
    renderOpen(<StoreTipBox />);
    expect(screen.getByText("Tudo em ordem por aqui!")).toBeTruthy();
    cleanup();

    useGetStoreTips.mockReturnValue({ isPending: false, isError: true, isFetching: false, refetch });
    renderOpen(<StoreTipBox />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("a atualização que falha não apaga as ideias que já estavam na tela", () => {
    givenTips([tip(1)]);
    useGetStoreTips.mockReturnValue({ ...useGetStoreTips(), isError: true });
    renderOpen(<StoreTipBox />);

    expect(shown()).toBe("PRODUTO 1");
    expect(screen.queryByText(/Não deu para buscar/)).toBeNull();
  });
});

describe("responder uma ideia", () => {
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const settle = (ms = THANKS_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

  /** O servidor aceita a resposta e a busca seguinte já traz a lista `next`. */
  function givenServer(next: StoreTipDto[]) {
    registerStoreTipEvent.mockResolvedValue({ id: 77, hiddenDays: 30 });
    vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async () => givenTips(next));
  }

  const renderBox = () =>
    renderOpen(
      <>
        <StoreTipBox />
        <Toaster />
      </>,
    );

  it("Já fiz: comemora, guarda e mostra a que entrou no lugar", async () => {
    givenTips([tip(1), tip(2)]);
    givenServer([tip(3), tip(2)]);
    renderBox();

    click("Já fiz");
    expect(screen.getByText("Boa! Mais uma sugestão feita.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "PRODUTO 1" })).toBeNull();
    expect(screen.getByRole("button", { name: "Próxima sugestão" })).toHaveProperty("disabled", true);

    await settle();
    // A ideia vai inteira: os números que estavam na tela ficam no histórico.
    expect(registerStoreTipEvent).toHaveBeenCalledExactlyOnceWith(tip(1), "Done");
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: getStoreTipsQueryKey() });
    expect(shown()).toBe("PRODUTO 3");
    expect(screen.queryByText("Boa! Mais uma sugestão feita.")).toBeNull();
    expect(screen.getByText("Se ainda fizer sentido, ela volta daqui a 30 dias.")).toBeTruthy();
  });

  it("Pular numa dupla manda os dois produtos", async () => {
    const pair = tip(1, { kind: "PlaceTogether", companion: { productGroupId: 9, name: "GARFO" } });
    givenTips([pair]);
    givenServer([]);
    renderBox();

    click("Pular");
    expect(screen.getByText("Certo, essa fica para depois.")).toBeTruthy();

    await settle();
    expect(registerStoreTipEvent).toHaveBeenCalledExactlyOnceWith(pair, "Skipped");
    expect(screen.getByText("Tudo em ordem por aqui!")).toBeTruthy();
  });

  it("Desfazer apaga a resposta e traz a ideia de volta", async () => {
    givenTips([tip(1), tip(2)]);
    givenServer([tip(3), tip(2)]);
    undoStoreTipEvent.mockResolvedValue(undefined);
    renderBox();
    click("Já fiz");
    await settle();

    vi.mocked(queryClient.invalidateQueries).mockImplementation(async () => givenTips([tip(1), tip(2)]));
    fireEvent.click(screen.getByText("Desfazer"));
    await settle(0);
    cleanup();
    renderBox();

    expect(undoStoreTipEvent).toHaveBeenCalledExactlyOnceWith(77);
    expect(shown()).toBe("PRODUTO 1");
  });

  it("se não gravar, a ideia volta e o aviso diz", async () => {
    givenTips([tip(1), tip(2)]);
    registerStoreTipEvent.mockRejectedValue(new Error("caiu"));
    renderBox();

    click("Já fiz");
    await settle();

    expect(shown()).toBe("PRODUTO 1");
    expect(screen.getByText("Não deu para guardar a resposta")).toBeTruthy();
    expect(screen.queryByText("Desfazer")).toBeNull();
  });

  it("gravou mas a lista nova não veio: a respondida sai do que está guardado", async () => {
    givenTips([tip(1), tip(2)]);
    queryClient.setQueryData(getStoreTipsQueryKey(), useGetStoreTips().data);
    registerStoreTipEvent.mockResolvedValue({ id: 77, hiddenDays: 7 });
    renderBox();

    click("Pular");
    await settle();

    const kept = queryClient.getQueryData<StoreTipsDto>(getStoreTipsQueryKey());
    expect(kept?.items.map((item) => item.product.productGroupId)).toEqual([2]);
  });

  it("o clique no botão de ação entra no histórico, e se não gravar ninguém fica sabendo", async () => {
    givenTips([tip(1), tip(2)]);
    registerStoreTipEvent.mockRejectedValue(new Error("caiu"));
    renderBox();

    fireEvent.click(screen.getByRole("link", { name: "Ver produto" }));
    await settle();

    expect(registerStoreTipEvent).toHaveBeenCalledExactlyOnceWith(tip(1), "ActionOpened");
    expect(shown()).toBe("PRODUTO 1");
    expect(screen.queryByText("Não deu para guardar a resposta")).toBeNull();
  });

  it("o nome do produto conta como o botão só quando leva ao mesmo lugar", async () => {
    registerStoreTipEvent.mockResolvedValue({ id: 1, hiddenDays: 0 });
    givenTips([tip(1)]);
    renderBox();
    fireEvent.click(screen.getByRole("link", { name: "PRODUTO 1" }));
    await settle();
    expect(registerStoreTipEvent).toHaveBeenCalledExactlyOnceWith(tip(1), "ActionOpened");

    cleanup();
    registerStoreTipEvent.mockClear();
    givenTips([tip(2, { kind: "Promotion", daysWithoutSales: 90, stockCost: 50 })]);
    renderBox();
    fireEvent.click(screen.getByRole("link", { name: "PRODUTO 2" }));
    await settle();
    expect(registerStoreTipEvent).not.toHaveBeenCalled();
  });

  it("depois de responder, a caixa não troca mais sozinha", async () => {
    givenTips([tip(1), tip(2)]);
    givenServer([tip(3), tip(2)]);
    renderBox();

    click("Pular");
    await settle();
    tick(TIP_INTERVAL_MS * 3);

    expect(shown()).toBe("PRODUTO 3");
  });
});

describe("Início com a caixa de ideias", () => {
  it("se a caixa quebrar, os botões continuam na tela", () => {
    // O Início é o destino do "Início" da tela de erro: não pode ter o que cair.
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response()));
    useGetStoreTips.mockImplementation(() => {
      throw new Error("resposta inesperada");
    });
    render(<HomePage />);

    expect(screen.getByRole("navigation", { name: "Atalhos" })).toBeTruthy();
    expect(screen.queryByText("Sugestão inteligente")).toBeNull();
    expect(screen.queryByText("Algo deu errado")).toBeNull();
  });
});
