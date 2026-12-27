import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PendingSale, PendingWriteOff } from "@/offline";

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  sync: vi.fn(),
  online: true,
  retryPendingSale: vi.fn(),
  retryPendingWriteOff: vi.fn(),
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/use-offline-pdv", () => ({
  useOfflinePdv: () => ({
    sync: mocks.sync,
    updateLocalDatabase: vi.fn(),
    refreshCounts: vi.fn(),
    snapshotError: null,
    online: mocks.online,
  }),
}));

vi.mock("@/offline", () => ({
  listPendingSales: vi.fn().mockResolvedValue([]),
  listPendingWriteOffs: vi.fn().mockResolvedValue([]),
  removePendingSale: vi.fn(),
  removePendingWriteOff: vi.fn(),
  retryPendingSale: mocks.retryPendingSale,
  retryPendingWriteOff: mocks.retryPendingWriteOff,
}));

const { useOfflineQueue } = await import("../use-offline-queue");

/** Desfecho de uma rodada em que nada subiu e nada foi recusado. */
function nadaSubiu() {
  return {
    sales: { created: 0, duplicated: 0, rejected: 0, remaining: 2 },
    writeOffs: { sent: 0, rejected: 0, remaining: 1 },
    remaining: 3,
  };
}

describe("useOfflineQueue — o aviso do Sincronizar", () => {
  beforeEach(() => vi.clearAllMocks());

  it("com a conexão caindo no meio, não diz que sincronizou", async () => {
    mocks.sync.mockResolvedValue(nadaSubiu());
    const { result } = renderHook(() => useOfflineQueue({ sessionId: 1 }));

    await act(() => result.current.syncNow());

    const aviso = mocks.toast.mock.calls.at(-1)?.[0];
    expect(aviso.title).toBe("A fila não subiu");
    expect(aviso.variant).toBe("warning");
  });

  it("o que subiu de fato continua em verde", async () => {
    mocks.sync.mockResolvedValue({
      sales: { created: 2, duplicated: 0, rejected: 0, remaining: 0 },
      writeOffs: { sent: 0, rejected: 0, remaining: 0 },
      remaining: 0,
    });
    const { result } = renderHook(() => useOfflineQueue({ sessionId: 1 }));

    await act(() => result.current.syncNow());

    const aviso = mocks.toast.mock.calls.at(-1)?.[0];
    expect(aviso.title).toBe("Fila sincronizada");
    expect(String(aviso.className)).toContain("emerald");
  });
});

describe("useOfflineQueue — Reenviar", () => {
  const VENDA = { clientReference: "venda-1", offlineNumber: 14 } as PendingSale;
  const BAIXA = { clientReference: "baixa-1" } as PendingWriteOff;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.online = true;
  });

  it("com internet, envia na hora e mostra o resultado", async () => {
    // REGRESSÃO: o aviso prometia "a próxima sincronização", que só vinha se a
    // conexão caísse e voltasse.
    mocks.sync.mockResolvedValue({
      sales: { created: 1, duplicated: 0, rejected: 0, remaining: 0 },
      writeOffs: { sent: 1, rejected: 0, remaining: 0 },
      remaining: 0,
    });
    const { result } = renderHook(() => useOfflineQueue({ sessionId: 1 }));

    await act(() => result.current.retrySale(VENDA));
    expect(mocks.retryPendingSale).toHaveBeenCalledWith(VENDA);
    expect(mocks.sync).toHaveBeenCalledTimes(1);
    expect(mocks.toast.mock.calls.at(-1)?.[0].title).toBe("Fila sincronizada");

    await act(() => result.current.retryWriteOff(BAIXA));
    expect(mocks.retryPendingWriteOff).toHaveBeenCalledWith(BAIXA);
    expect(mocks.sync).toHaveBeenCalledTimes(2);
  });

  it("sem internet, só devolve para a fila e diz quando sobe", async () => {
    mocks.online = false;
    const { result } = renderHook(() => useOfflineQueue({ sessionId: 1 }));

    await act(() => result.current.retrySale(VENDA));

    expect(mocks.sync).not.toHaveBeenCalled();
    expect(mocks.toast.mock.calls.at(-1)?.[0].title).toBe("Venda reenfileirada");
  });
});
