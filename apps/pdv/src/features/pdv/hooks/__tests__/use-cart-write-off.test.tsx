import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, STOCK_WRITE_OFF_REASON } from "@workspace/api-client-react";
import { EMPTY_CONSUMER, usePdvStore } from "@/stores/use-pdv-store";

const registerWriteOff = vi.fn();
const refreshCounts = vi.fn();
const toast = vi.fn();
let offlineState = { online: true, hasLocalDatabase: true };

vi.mock("@/services/stock-write-off.service", () => ({
  registerWriteOff: (...args: unknown[]) => registerWriteOff(...args),
}));

vi.mock("@/hooks/use-offline-pdv", () => ({
  useOfflinePdv: () => ({ ...offlineState, refreshCounts }),
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast }),
}));

const { useCartWriteOff } = await import("../use-cart-write-off");

const COPO = {
  id: "linha-1",
  productId: 4,
  name: "Copo de vidro",
  barcode: "7890000000004",
  price: 9,
  quantity: 2,
  discount: 0,
  availableStock: 3,
};

const onDone = vi.fn();

function render() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...renderHook(() => useCartWriteOff({ onDone }), { wrapper }), invalidate };
}

describe("useCartWriteOff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    offlineState = { online: true, hasLocalDatabase: true };
    registerWriteOff.mockResolvedValue({ id: 1, totalQuantity: 2, offline: false });
    refreshCounts.mockResolvedValue(undefined);
    usePdvStore.setState({
      status: "CHECKOUT",
      items: [COPO],
      globalDiscount: 0,
      coupon: null,
      consumer: { ...EMPTY_CONSUMER, customerId: 3, name: "Ana" },
      editingSaleId: null,
      saleClientReference: null,
    });
  });

  it("começa sem motivo, e sem motivo não grava", async () => {
    const { result } = render();

    expect(result.current.reason).toBeNull();
    expect(result.current.canConfirm).toBe(false);

    await act(async () => {
      await result.current.confirm();
    });
    expect(registerWriteOff).not.toHaveBeenCalled();
  });

  it("grava só produto e quantidade, esvazia o carrinho e devolve o cursor", async () => {
    const { result, invalidate } = render();

    act(() => {
      result.current.setReason(STOCK_WRITE_OFF_REASON.Loss);
      result.current.setNotes("caiu da prateleira");
    });
    await act(async () => {
      await result.current.confirm();
    });

    const [payload, options] = registerWriteOff.mock.calls[0];
    expect(payload).toEqual({
      reason: STOCK_WRITE_OFF_REASON.Loss,
      items: [{ productId: 4, quantity: 2, productName: "Copo de vidro" }],
      notes: "caiu da prateleira",
    });
    expect(options.offline).toBe(false);
    expect(typeof options.clientReference).toBe("string");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["pdv-products"] });

    const state = usePdvStore.getState();
    expect(state.items).toEqual([]);
    expect(state.status).toBe("IDLE");
    expect(state.consumer.customerId).toBeNull();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.reason).toBeNull();
  });

  it("usa a chave da venda em andamento: o reenvio depois de um erro é o mesmo", async () => {
    registerWriteOff.mockRejectedValueOnce(new ApiError("Gateway Timeout", 504, null));
    const { result } = render();

    act(() => result.current.setReason(STOCK_WRITE_OFF_REASON.Consumption));
    await act(async () => {
      await result.current.confirm();
    });

    // Recusada: o carrinho fica, com a chave guardada para a próxima tentativa.
    expect(usePdvStore.getState().items).toHaveLength(1);
    expect(onDone).not.toHaveBeenCalled();
    const first = registerWriteOff.mock.calls[0][1].clientReference;
    expect(usePdvStore.getState().saleClientReference).toBe(first);

    await act(async () => {
      await result.current.confirm();
    });
    expect(registerWriteOff.mock.calls[1][1].clientReference).toBe(first);
  });

  it("sem internet vai para a fila, sem recarregar do servidor", async () => {
    offlineState = { online: false, hasLocalDatabase: true };
    registerWriteOff.mockResolvedValue({ id: null, totalQuantity: 2, offline: true });
    const { result, invalidate } = render();

    act(() => result.current.setReason(STOCK_WRITE_OFF_REASON.Donation));
    await act(async () => {
      await result.current.confirm();
    });

    expect(registerWriteOff.mock.calls[0][1].offline).toBe(true);
    expect(invalidate).not.toHaveBeenCalled();
    expect(usePdvStore.getState().items).toEqual([]);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Baixa registrada offline" }));
  });

  it("acima do estoque somado não deixa confirmar", async () => {
    usePdvStore.setState({ items: [COPO, { ...COPO, id: "linha-2" }] });
    const { result } = render();

    act(() => result.current.setReason(STOCK_WRITE_OFF_REASON.Loss));

    expect(result.current.lines[0].quantity).toBe(4);
    expect(result.current.shortages).toHaveLength(1);
    expect(result.current.canConfirm).toBe(false);
    await act(async () => {
      await result.current.confirm();
    });
    expect(registerWriteOff).not.toHaveBeenCalled();
  });
});
