import React from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InventoryItemDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  useGetInventoryDashboard: vi.fn(),
  useGetPurchaseBudget: vi.fn(),
  useGetStockCountSummary: vi.fn(),
  getAllInventoryItems: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetInventoryDashboard: mocks.useGetInventoryDashboard,
  useGetPurchaseBudget: mocks.useGetPurchaseBudget,
  useGetStockCountSummary: mocks.useGetStockCountSummary,
  getAllInventoryItems: mocks.getAllInventoryItems,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useInventoryDashboard } = await import("../useInventoryDashboard");

const item = { id: 1, productName: "CANECA", stock: 3, totalCost: 12 } as InventoryItemDto;

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useInventoryDashboard(), { wrapper });
}

describe("useInventoryDashboard", () => {
  const createObjectURL = vi.fn(() => "blob:planilha");
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetInventoryDashboard.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      isFetching: true,
    });
    mocks.useGetPurchaseBudget.mockReturnValue({ data: { workingCapital: 1200, stockDays: 180 } });
    mocks.useGetStockCountSummary.mockReturnValue({ data: undefined });
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("pede seis meses por padrão e troca o período", () => {
    const { result } = setup();

    expect(mocks.useGetInventoryDashboard).toHaveBeenLastCalledWith(6);
    act(() => result.current.setMonths(12));
    expect(mocks.useGetInventoryDashboard).toHaveBeenLastCalledWith(12);
  });

  it("Capital de Giro e dias de estoque vêm da Carteira do mês atual", () => {
    const { result } = setup();

    expect(mocks.useGetPurchaseBudget).toHaveBeenCalledWith();
    expect(result.current.budget).toEqual({ workingCapital: 1200, stockDays: 180 });
  });

  it("exporta a planilha com todas as variações com saldo", async () => {
    mocks.getAllInventoryItems.mockResolvedValue([item]);
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { result } = setup();

    await act(() => result.current.exportSpreadsheet());

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clique).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:planilha");
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Planilha exportada" }));
    expect(result.current.exporting).toBe(false);
    clique.mockRestore();
  });

  it("sem produto com estoque, avisa e não baixa nada", async () => {
    mocks.getAllInventoryItems.mockResolvedValue([]);
    const { result } = setup();

    await act(() => result.current.exportSpreadsheet());

    expect(createObjectURL).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "warning" }));
  });

  it("falha da rede vira aviso de erro e libera o botão", async () => {
    mocks.getAllInventoryItems.mockRejectedValue(new Error("offline"));
    const { result } = setup();

    await act(() => result.current.exportSpreadsheet());

    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
    expect(result.current.exporting).toBe(false);
  });
});
