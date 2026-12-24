import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreTipDto } from "@workspace/api-client-react";
import HomePage from "@/pages/home";
import { StoreTipBox } from "../components/StoreTipBox";
import { TIP_INTERVAL_MS } from "../hooks/useTipRotation";

/**
 * A caixa "Ideias para a loja" do Início (23/12/2026). O que se trava é o que um
 * carrossel costuma errar — trocar no meio da leitura, esconder só dos olhos — e a
 * promessa da tela: os botões não dependem dela.
 */

const useGetStoreTips = vi.fn();

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStoreTips: () => useGetStoreTips(),
}));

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
});

describe("StoreTipBox", () => {
  it("mostra uma ideia por vez, com o produto e a ação como links", () => {
    givenTips([tip(1), tip(2)]);
    render(<StoreTipBox />);

    expect(screen.getByRole("link", { name: "PRODUTO 1" }).getAttribute("href")).toBe("/produtos/1/detalhes");
    expect(screen.getAllByRole("link", { name: "Ver produto" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "PRODUTO 2" })).toBeNull();
  });

  it("só baixa a foto da ideia da vez", () => {
    givenTips([tip(1), tip(2)]);
    const { container } = render(<StoreTipBox />);

    expect([...container.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      expect.stringContaining("/img/1.jpg"),
    ]);
  });

  it("começa numa ideia sorteada, e o sorteio mais alto ainda cai na lista", () => {
    vi.mocked(Math.random).mockReturnValue(0.999);
    givenTips([tip(1), tip(2), tip(3)]);
    render(<StoreTipBox />);

    expect(shown()).toBe("PRODUTO 3");
  });

  it("troca sozinha, e dá a volta", () => {
    givenTips([tip(1), tip(2)]);
    render(<StoreTipBox />);

    tick();
    expect(shown()).toBe("PRODUTO 2");
    tick();
    expect(shown()).toBe("PRODUTO 1");
  });

  it("espera enquanto o mouse ou o foco estão nela", () => {
    givenTips([tip(1), tip(2)]);
    render(<StoreTipBox />);
    const box = screen.getByRole("region", { name: "Ideias para a loja" });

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
    render(<StoreTipBox />);

    fireEvent.click(screen.getByRole("button", { name: "Ideia anterior" }));
    expect(shown()).toBe("PRODUTO 3");
    fireEvent.click(screen.getByRole("button", { name: "Mostrar outra ideia" }));
    fireEvent.click(screen.getByRole("button", { name: "Próxima ideia" }));
    expect(shown()).toBe("PRODUTO 2");

    tick(TIP_INTERVAL_MS * 5);
    expect(shown()).toBe("PRODUTO 2");
  });

  it("não troca sozinha para quem pediu menos movimento, nem com a aba oculta", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    givenTips([tip(1), tip(2)]);
    render(<StoreTipBox />);
    tick(TIP_INTERVAL_MS * 2);
    expect(shown()).toBe("PRODUTO 1");
    cleanup();

    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    render(<StoreTipBox />);
    tick(TIP_INTERVAL_MS * 2);
    expect(shown()).toBe("PRODUTO 1");

    hidden.mockReturnValue(false);
    tick();
    expect(shown()).toBe("PRODUTO 2");
  });

  it("com uma ideia só, não há o que trocar", () => {
    givenTips([tip(1)]);
    render(<StoreTipBox />);

    expect(screen.queryByRole("button", { name: "Próxima ideia" })).toBeNull();
    expect(screen.getByRole("button", { name: "Mostrar outra ideia" })).toHaveProperty("disabled", true);
  });

  it("carregando, sem ideia e sem rede ficam na mesma caixa", () => {
    useGetStoreTips.mockReturnValue({ isPending: true, isError: false, isFetching: true, refetch });
    render(<StoreTipBox />);
    expect(screen.getByText("Pensando em ideias para a loja…")).toBeTruthy();
    cleanup();

    givenTips([]);
    render(<StoreTipBox />);
    expect(screen.getByText("Tudo em ordem por aqui!")).toBeTruthy();
    cleanup();

    useGetStoreTips.mockReturnValue({ isPending: false, isError: true, isFetching: false, refetch });
    render(<StoreTipBox />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("a atualização que falha não apaga as ideias que já estavam na tela", () => {
    givenTips([tip(1)]);
    useGetStoreTips.mockReturnValue({ ...useGetStoreTips(), isError: true });
    render(<StoreTipBox />);

    expect(shown()).toBe("PRODUTO 1");
    expect(screen.queryByText(/Não consegui/)).toBeNull();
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
    expect(screen.queryByText("Ideias para a loja")).toBeNull();
    expect(screen.queryByText("Algo deu errado")).toBeNull();
  });
});
