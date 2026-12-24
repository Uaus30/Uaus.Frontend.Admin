import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screenHistory } from "@/lib/screen-history";
import { settleHistory as settle } from "@/lib/__tests__/settle-history";
import { useScreenScroll } from "../use-screen-scroll";

/** O jsdom não tem layout: a altura do conteúdo é a deste arquivo. */
let maxScroll = 0;
let grow: () => void = () => {};

class FakeResizeObserver {
  constructor(callback: () => void) {
    grow = callback;
  }
  observe() {}
  disconnect() {
    grow = () => {};
  }
}

function Shell() {
  return (
    <main ref={useScreenScroll()} data-testid="area">
      <div />
    </main>
  );
}

const area = () => screen.getByTestId("area");

function mount() {
  render(<Shell />);
}

/** O navegador não rola além do fim do conteúdo. */
function limitScroll() {
  let top = 0;
  Object.defineProperty(HTMLElement.prototype, "scrollTop", {
    configurable: true,
    get: () => Math.min(top, maxScroll),
    set: (value: number) => {
      top = Math.min(value, maxScroll);
    },
  });
}

function scrollTo(top: number) {
  area().scrollTop = top;
  area().dispatchEvent(new Event("scroll"));
}

function open(path: string) {
  act(() => window.history.pushState(null, "", path));
}

async function pressBack() {
  act(() => window.history.back());
  await settle();
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  maxScroll = 2000;
  limitScroll();
  open("/lista");
  mount();
  scrollTo(800);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (HTMLElement.prototype as { scrollTop?: number }).scrollTop;
});

describe("useScreenScroll", () => {
  it("tela nova abre no topo, e o voltar devolve ao ponto da lista", async () => {
    open("/detalhe");
    expect(area().scrollTop).toBe(0);

    await pressBack();
    expect(area().scrollTop).toBe(800);
  });

  it("espera a lista carregar, sem gravar a posição da lista ainda curta", async () => {
    open("/detalhe");
    maxScroll = 100;
    await pressBack();
    expect(area().scrollTop).toBe(100);
    area().dispatchEvent(new Event("scroll"));

    maxScroll = 2000;
    act(() => grow());
    expect(area().scrollTop).toBe(800);

    // Restaurado, volta a acompanhar.
    scrollTo(300);
    open("/detalhe");
    await pressBack();
    expect(area().scrollTop).toBe(300);
  });

  it("quem mexe na tela antes de a lista carregar não é puxado de volta", async () => {
    open("/detalhe");
    maxScroll = 100;
    await pressBack();

    window.dispatchEvent(new Event("touchstart"));
    scrollTo(20);
    maxScroll = 2000;
    act(() => grow());
    expect(area().scrollTop).toBe(20);
  });

  it("diálogo aberto e fechado não mexe na rolagem", async () => {
    const release = screenHistory.registerOverlay(() => {});
    await settle();
    expect(area().scrollTop).toBe(800);
    release();
    await settle();
    expect(area().scrollTop).toBe(800);
  });

  it("desiste depois de um tempo se a lista encolheu", async () => {
    open("/detalhe");
    maxScroll = 100;
    await pressBack();
    vi.useFakeTimers();
    cleanup();
    mount();
    act(() => vi.advanceTimersByTime(5_000));

    maxScroll = 2000;
    act(() => grow());
    expect(area().scrollTop).toBe(100);
  });
});
