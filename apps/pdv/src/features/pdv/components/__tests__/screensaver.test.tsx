import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle } from "@workspace/ui";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SCREENSAVER_SETTINGS, useScreensaverStore } from "@/stores/use-screensaver-store";

const mocks = vi.hoisted(() => ({
  preloadBanner: vi.fn<(src: string) => Promise<boolean>>(),
  reportPdvError: vi.fn(),
}));

vi.mock("../../lib/screensaver-banners", () => ({
  SCREENSAVER_BANNERS: ["a.png", "b.png", "c.png"],
  preloadBanner: mocks.preloadBanner,
}));
vi.mock("@/lib/client-logger", () => ({ reportPdvError: mocks.reportPdvError }));

const { Screensaver } = await import("../screensaver");
const { SaleSearchPanel } = await import("../sale-search-panel");

const overlay = () => screen.queryByTestId("screensaver");
const currentBanner = () =>
  overlay()?.querySelector('[data-current="true"] img')?.getAttribute("src") ?? null;

/**
 * Segundo a segundo, e não de uma vez: dentro de um `act` só, o React guarda as
 * mudanças de estado para o fim, e o tempo passaria sem o descanso reagir.
 */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 1_000) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, 1_000)));
  }
}

function moveMouse(x: number, y: number, target: Element = document.body) {
  fireEvent(target, new MouseEvent("pointermove", { bubbles: true, screenX: x, screenY: y }));
}

/**
 * O gesto inteiro do navegador, na ordem em que ele o dispara. Se o elemento sai
 * da tela no primeiro evento (é o caso dos banners), os outros caem no que ficou
 * embaixo.
 */
function clickOn(target: Element) {
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
    const hit = target.isConnected ? target : document.body;
    fireEvent(hit, new MouseEvent(type, { bubbles: true, cancelable: true }));
  }
}

async function setup(counter?: ReactNode) {
  const view = render(
    <>
      {counter}
      <Screensaver />
    </>,
  );
  // Os banners terminam de carregar.
  await act(() => vi.advanceTimersByTimeAsync(0));
  return view;
}

describe("Screensaver", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.preloadBanner.mockResolvedValue(true);
    useScreensaverStore.setState({ settings: DEFAULT_SCREENSAVER_SETTINGS });
    window.innerWidth = 1366;
    window.innerHeight = 768;
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "wakeLock");
    Reflect.deleteProperty(document, "hidden");
  });

  it("entra depois de 60 s parado, e não antes", async () => {
    await setup();
    await pass(59_000);
    expect(overlay()).toBeNull();

    await pass(2_000);
    expect(overlay()).not.toBeNull();
  });

  it("mexer o mouse recomeça a contagem", async () => {
    await setup();
    moveMouse(0, 0);
    await pass(50_000);
    moveMouse(50, 50);
    await pass(50_000);
    expect(overlay()).toBeNull();
  });

  it("mexer o mouse volta para o PDV na hora", async () => {
    await setup();
    moveMouse(100, 100);
    await pass(61_000);

    moveMouse(110, 100);
    expect(overlay()).toBeNull();
  });

  it("o movimento falso do navegador, com o mouse parado, não fecha", async () => {
    await setup();
    moveMouse(100, 100);
    await pass(61_000);

    moveMouse(100, 100);
    expect(overlay()).not.toBeNull();
  });

  it("acorda quantas vezes for preciso", async () => {
    await setup();
    moveMouse(0, 0);
    for (let round = 1; round <= 5; round++) {
      await pass(61_000);
      expect(overlay()).not.toBeNull();
      moveMouse(round * 20, 0);
      expect(overlay()).toBeNull();
    }
  });

  it("troca de banner no tempo configurado e dá a volta", async () => {
    useScreensaverStore.getState().update({ bannerSeconds: 5 });
    await setup();
    await pass(60_000);
    expect(currentBanner()).toBe("a.png");
    await pass(5_000);
    expect(currentBanner()).toBe("b.png");
    await pass(10_000);
    expect(currentBanner()).toBe("a.png");
  });

  it("o descanso seguinte começa no próximo banner", async () => {
    await setup();
    await pass(61_000);
    fireEvent.wheel(document.body);
    await pass(61_000);
    expect(currentBanner()).toBe("b.png");
  });

  it("não perde o que estava sendo feito: campo, texto e foco continuam", async () => {
    await setup(<input aria-label="Busca" />);
    const search = screen.getByLabelText<HTMLInputElement>("Busca");
    search.focus();
    fireEvent.change(search, { target: { value: "balde" } });
    moveMouse(0, 0);

    await pass(61_000);
    moveMouse(40, 0);

    expect(screen.getByLabelText("Busca")).toBe(search);
    expect(search.value).toBe("balde");
    expect(document.activeElement).toBe(search);
  });

  describe("o gesto que acorda não mexe na venda", () => {
    it("o clique é engolido, e o seguinte funciona", async () => {
      const onClick = vi.fn();
      await setup(<button onClick={onClick}>Confirmar Pagamento</button>);
      await pass(61_000);

      clickOn(screen.getByText("Confirmar Pagamento"));
      expect(overlay()).toBeNull();
      expect(onClick).not.toHaveBeenCalled();

      clickOn(screen.getByText("Confirmar Pagamento"));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("pegar no mouse e clicar no mesmo gesto também não clica no botão de baixo", async () => {
      const onClick = vi.fn();
      await setup(<button onClick={onClick}>Remover</button>);
      moveMouse(0, 0);
      await pass(61_000);

      moveMouse(30, 0);
      await pass(100);
      clickOn(screen.getByText("Remover"));
      expect(onClick).not.toHaveBeenCalled();

      await pass(500);
      clickOn(screen.getByText("Remover"));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("o clique não fecha o diálogo aberto embaixo", async () => {
      const onOpenChange = vi.fn();
      await setup(
        <Dialog open onOpenChange={onOpenChange}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Pagamento</DialogTitle>
          </DialogContent>
        </Dialog>,
      );
      await pass(61_000);

      clickOn(overlay()!);
      await pass(1_000);

      expect(overlay()).toBeNull();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it.each(["Enter", " ", "Escape", "F2", "Tab", "Backspace"])(
      "a tecla %j só acorda, mesmo segurada",
      async (key) => {
        const onKeyDown = vi.fn();
        await setup(<button onKeyDown={onKeyDown}>Confirmar</button>);
        const button = screen.getByText("Confirmar");
        button.focus();
        await pass(61_000);

        expect(fireEvent.keyDown(button, { key, code: key })).toBe(false);
        expect(overlay()).toBeNull();
        fireEvent.keyDown(button, { key, code: key, repeat: true });
        fireEvent.keyUp(button, { key, code: key });
        expect(onKeyDown).not.toHaveBeenCalled();

        fireEvent.keyDown(button, { key, code: key });
        expect(onKeyDown).toHaveBeenCalledTimes(1);
      },
    );
  });

  it("o bipe do leitor acorda e chega inteiro, do primeiro dígito ao Enter", async () => {
    const keys: string[] = [];
    await setup(<input aria-label="Busca" onKeyDown={(event) => keys.push(event.key)} />);
    const search = screen.getByLabelText("Busca");
    search.focus();
    await pass(61_000);

    for (const key of ["7", "8", "9", "Enter"]) fireEvent.keyDown(search, { key, code: key });

    expect(overlay()).toBeNull();
    expect(keys).toEqual(["7", "8", "9", "Enter"]);
  });

  it("num valor já digitado, a tecla que acorda não entra", async () => {
    const onKeyDown = vi.fn();
    await setup(<input aria-label="Valor recebido" defaultValue="50" onKeyDown={onKeyDown} />);
    const field = screen.getByLabelText("Valor recebido");
    field.focus();
    await pass(61_000);

    fireEvent.keyDown(field, { key: "5", code: "Digit5" });
    expect(overlay()).toBeNull();
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it("na busca de vendas, o bipe seguinte chega inteiro apesar do código anterior no campo", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
    await setup(
      <QueryClientProvider client={queryClient}>
        <SaleSearchPanel
          busySaleId={null}
          currentUserId={1}
          onPrintSaleReceipt={vi.fn()}
          onEditSale={vi.fn()}
          onCancelSale={vi.fn()}
          onReturnSale={vi.fn()}
        />
      </QueryClientProvider>,
    );
    const field = screen.getByLabelText("Procurar venda");
    field.focus();
    fireEvent.change(field, { target: { value: "7891000000011" } });
    await pass(61_000);
    expect(overlay()).not.toBeNull();

    // `true`: ninguém cancelou a tecla, e o navegador a escreve no campo.
    expect(fireEvent.keyDown(field, { key: "7", code: "Digit7" })).toBe(true);
    expect(overlay()).toBeNull();
  });

  it("desligado nas preferências, não entra; desligado com os banners na tela, sai", async () => {
    await setup();
    await pass(61_000);
    act(() => useScreensaverStore.getState().update({ enabled: false }));
    expect(overlay()).toBeNull();

    await pass(600_000);
    expect(overlay()).toBeNull();
  });

  it("no celular não entra", async () => {
    window.innerWidth = 390;
    window.innerHeight = 844;
    await setup();
    await pass(120_000);
    expect(overlay()).toBeNull();
  });

  it("com a janela escondida não entra, e a volta recomeça a contagem", async () => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    await setup();
    await pass(120_000);
    expect(overlay()).toBeNull();

    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    fireEvent(document, new Event("visibilitychange"));
    await pass(30_000);
    expect(overlay()).toBeNull();
  });

  it("depois de a página ficar congelada (caixa de impressão), conta de novo", async () => {
    await setup();
    await pass(10_000);
    vi.setSystemTime(Date.now() + 120_000);
    await pass(5_000);
    expect(overlay()).toBeNull();
  });

  it("banner que não carregou fica de fora; sem nenhum, o descanso não entra", async () => {
    mocks.preloadBanner.mockImplementation((src) => Promise.resolve(src === "b.png"));
    const { unmount } = await setup();
    await pass(61_000);
    expect(currentBanner()).toBe("b.png");
    unmount();

    mocks.preloadBanner.mockResolvedValue(false);
    await setup();
    await pass(300_000);
    expect(overlay()).toBeNull();
  });

  describe("não deixar o computador suspender", () => {
    function stubWakeLock(request: () => Promise<unknown>) {
      Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    }

    it("segura a tela só enquanto os banners aparecem", async () => {
      const release = vi.fn(() => Promise.resolve());
      const request = vi.fn(() => Promise.resolve({ release }));
      stubWakeLock(request);
      await setup();
      await pass(50_000);
      expect(request).not.toHaveBeenCalled();

      await pass(11_000);
      expect(request).toHaveBeenCalledWith("screen");
      expect(release).not.toHaveBeenCalled();

      fireEvent.wheel(document.body);
      expect(release).toHaveBeenCalledTimes(1);
    });

    it("resposta que chega depois da volta é devolvida", async () => {
      const release = vi.fn(() => Promise.resolve());
      let grant: (lock: unknown) => void = () => undefined;
      stubWakeLock(() => new Promise((resolve) => (grant = resolve)));
      await setup();
      await pass(61_000);
      fireEvent.wheel(document.body);
      grant({ release });
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(release).toHaveBeenCalledTimes(1);
    });

    it("recusado pelo navegador, os banners aparecem e saem do mesmo jeito", async () => {
      stubWakeLock(() => Promise.reject(new Error("bateria fraca")));
      await setup();
      await pass(61_000);
      expect(overlay()).not.toBeNull();
      fireEvent.wheel(document.body);
      expect(overlay()).toBeNull();
    });
  });

  it("um erro no descanso não derruba o PDV", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: () => {
          throw new Error("quebrou");
        },
      },
    });
    await setup(<p>Resumo da Venda</p>);
    await pass(61_000);

    expect(overlay()).toBeNull();
    expect(screen.getByText("Resumo da Venda")).toBeTruthy();
    expect(mocks.reportPdvError).toHaveBeenCalled();
    vi.mocked(console.error).mockRestore();
  });
});
