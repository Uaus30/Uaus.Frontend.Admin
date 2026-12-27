import React, { type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAuthSession, type AuthSession } from "@workspace/api-client-react";

const watchConnectivity = vi.fn();
const setOnline = vi.fn();
const syncNow = vi.fn();
const refreshCounts = vi.fn();

vi.mock("@/offline", () => ({
  watchConnectivity: (...args: unknown[]) => watchConnectivity(...args),
}));

vi.mock("@/stores/use-offline-store", () => ({
  useOfflineStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({ setOnline, syncNow, refreshCounts }),
}));

const { useConnectivity } = await import("./use-connectivity");

/** Resumo de uma rodada que enviou uma venda ao servidor. */
function outcomeWithSale() {
  return {
    sales: { created: 1, duplicated: 0, rejected: 0, remaining: 0 },
    writeOffs: { sent: 0, rejected: 0, remaining: 0 },
    remaining: 0,
  };
}

/** Resumo de uma rodada que não saiu do lugar: a venda continua na fila. */
function outcomeStuck() {
  return {
    sales: { created: 0, duplicated: 0, rejected: 0, remaining: 1 },
    writeOffs: { sent: 0, rejected: 0, remaining: 0 },
    remaining: 1,
  };
}

function createWrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

/** Renderiza o hook e devolve o listener registrado no monitor de conexão. */
function renderConnectivity(client = new QueryClient(), shouldHold?: () => boolean) {
  let listener: ((online: boolean) => void) | null = null;
  watchConnectivity.mockImplementation((callback: (online: boolean) => void) => {
    listener = callback;
    return () => undefined;
  });

  renderHook(() => useConnectivity(shouldHold), { wrapper: createWrapper(client) });

  if (!listener) throw new Error("O monitor de conexão não foi registrado.");
  return listener as (online: boolean) => void;
}

beforeEach(() => {
  vi.clearAllMocks();
  refreshCounts.mockResolvedValue(undefined);
  syncNow.mockResolvedValue(null);
  setAuthSession({
    user: { id: 1, name: "Ana" },
    token: { value: "token", expiration: "2999-01-01T00:00:00" },
  } as unknown as AuthSession);
});

afterEach(() => {
  vi.useRealTimers();
  setAuthSession(null);
});

describe("useConnectivity", () => {
  it("deve sincronizar já na primeira sondagem online", async () => {
    // Regressão: a primeira sondagem era deliberadamente ignorada, então um PDV
    // que abria JÁ online com fila de uma queda anterior (queda de energia, F5)
    // nunca sincronizava sozinho — as vendas ficavam fora do servidor o turno
    // inteiro, até alguém clicar em "Sincronizar" ou tentar fechar o caixa.
    const listener = renderConnectivity();

    act(() => listener(true));

    expect(setOnline).toHaveBeenCalledWith(true);
    await waitFor(() => expect(syncNow).toHaveBeenCalledTimes(1));
  });

  it("não deve sincronizar quando a sondagem dá offline", () => {
    const listener = renderConnectivity();

    act(() => listener(false));

    expect(setOnline).toHaveBeenCalledWith(false);
    expect(syncNow).not.toHaveBeenCalled();
  });

  it("deve sincronizar de novo na reconexão", async () => {
    const listener = renderConnectivity();

    act(() => listener(true));
    act(() => listener(false));
    act(() => listener(true));

    await waitFor(() => expect(syncNow).toHaveBeenCalledTimes(2));
  });

  it("deve invalidar o cache só quando algo mudou no servidor", async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const listener = renderConnectivity(client);

    // Rodada sem nada a fazer: nenhum recarregamento.
    act(() => listener(true));
    await waitFor(() => expect(syncNow).toHaveBeenCalledTimes(1));
    expect(invalidate).not.toHaveBeenCalled();

    // Rodada que gravou venda: o histórico precisa refletir o que subiu.
    syncNow.mockResolvedValue(outcomeWithSale());
    act(() => listener(false));
    act(() => listener(true));
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1));
  });

  describe("a fila com a conexão sempre de pé (26/12/2026)", () => {
    /** Uma sondagem online, com a rodada dela terminada. */
    async function probeOnline(listener: (online: boolean) => void) {
      await act(async () => listener(true));
    }

    it("a venda que caiu na fila entre duas sondagens sobe na seguinte", async () => {
      // REGRESSÃO: sem mudança de estado nada disparava a rodada, e a venda
      // ficava presa no aparelho até o PDV ser reaberto.
      const listener = renderConnectivity();

      await probeOnline(listener);
      await probeOnline(listener);

      expect(syncNow).toHaveBeenCalledTimes(2);
    });

    it("sem sessão, espera o login em vez de colecionar recusa", async () => {
      setAuthSession(null);
      const listener = renderConnectivity();

      await probeOnline(listener);

      expect(setOnline).toHaveBeenCalledWith(true);
      expect(syncNow).not.toHaveBeenCalled();
    });

    it("espaça as rodadas que falham seguidas, e recomeça quando a conexão volta", async () => {
      vi.useFakeTimers({ now: 0 });
      syncNow.mockResolvedValue(outcomeStuck());
      const listener = renderConnectivity();

      const attemptsAt: number[] = [];
      for (let second = 0; second <= 120; second += 15) {
        vi.setSystemTime(second * 1000);
        const before = syncNow.mock.calls.length;
        await probeOnline(listener);
        if (syncNow.mock.calls.length > before) attemptsAt.push(second);
      }

      // 15 s, 30 s e 60 s de espera depois de cada falha.
      expect(attemptsAt).toEqual([0, 15, 45, 105]);

      act(() => listener(false));
      await probeOnline(listener);
      expect(syncNow).toHaveBeenCalledTimes(5);
    });

    it("venda recusada não é falha: o servidor respondeu", async () => {
      vi.useFakeTimers({ now: 0 });
      const refused = outcomeStuck();
      syncNow.mockResolvedValue({ ...refused, sales: { ...refused.sales, rejected: 1 } });
      const listener = renderConnectivity();

      await probeOnline(listener);
      await probeOnline(listener);

      expect(syncNow).toHaveBeenCalledTimes(2);
    });

    it("espera enquanto quem chamou pedir, e sobe na sondagem seguinte", async () => {
      const shouldHold = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
      const listener = renderConnectivity(new QueryClient(), shouldHold);

      await probeOnline(listener);
      expect(syncNow).not.toHaveBeenCalled();

      await probeOnline(listener);
      expect(syncNow).toHaveBeenCalledTimes(1);
    });
  });
});
