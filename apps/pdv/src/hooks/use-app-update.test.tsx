import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reloadForUpdate = vi.hoisted(() => vi.fn(() => true));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  reloadForUpdate,
}));

const { IDLE_MS, useAppUpdate } = await import("./use-app-update");
const { useAppUpdateStore } = await import("@/stores/use-app-update-store");
const { useOfflineStore } = await import("@/stores/use-offline-store");
const { usePdvStore } = await import("@/stores/use-pdv-store");

const update = vi.fn(() => Promise.resolve());

function renderUpdate() {
  const client = new QueryClient();
  return renderHook(() => useAppUpdate(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

/** Só a lista importa para o hook: ele olha se o carrinho está vazio. */
function setCart(items: unknown[]) {
  usePdvStore.setState({ items: items as ReturnType<typeof usePdvStore.getState>["items"] });
}

describe("useAppUpdate (PDV)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    setCart([]);
    useOfflineStore.setState({
      online: true,
      connectionChecked: true,
      syncing: false,
      refreshingSnapshot: false,
    });
    useAppUpdateStore.setState({
      ready: true,
      registration: { update } as unknown as ServiceWorkerRegistration,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("com o balcão parado há 30 s e o carrinho vazio, troca de versão", () => {
    renderUpdate();

    vi.advanceTimersByTime(IDLE_MS - 1);
    expect(reloadForUpdate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(5_000);
    expect(reloadForUpdate).toHaveBeenCalled();
  });

  it("nunca recarrega com venda no carrinho, por mais tempo que fique parado", () => {
    setCart([{}]);
    renderUpdate();

    vi.advanceTimersByTime(60 * 60_000);

    expect(reloadForUpdate).not.toHaveBeenCalled();
  });

  it("tecla ou bip recomeça a contagem dos 30 s", () => {
    renderUpdate();

    vi.advanceTimersByTime(25_000);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "7" }));
    vi.advanceTimersByTime(25_000);
    expect(reloadForUpdate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10_000);
    expect(reloadForUpdate).toHaveBeenCalled();
  });

  it.each([
    ["diálogo aberto", () => (document.body.innerHTML = '<div role="dialog"></div>')],
    ["sem internet", () => useOfflineStore.setState({ online: false })],
    ["sincronizando a fila", () => useOfflineStore.setState({ syncing: true })],
    [
      "busca com texto",
      () => {
        document.body.innerHTML = '<input value="balde" />';
        document.querySelector("input")!.focus();
      },
    ],
  ])("espera: %s", (_caso, preparar) => {
    preparar();
    renderUpdate();

    vi.advanceTimersByTime(5 * 60_000);

    expect(reloadForUpdate).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("sem versão pronta, procura de minuto em minuto, e nunca no meio da venda", () => {
    useAppUpdateStore.setState({ ready: false });
    renderUpdate();

    vi.advanceTimersByTime(60_000);
    expect(update).toHaveBeenCalledTimes(1);

    // Achar já instala e apaga os arquivos da versão anterior: com cliente, não.
    setCart([{}]);
    vi.advanceTimersByTime(5 * 60_000);
    expect(update).toHaveBeenCalledTimes(1);
    expect(reloadForUpdate).not.toHaveBeenCalled();
  });
});
