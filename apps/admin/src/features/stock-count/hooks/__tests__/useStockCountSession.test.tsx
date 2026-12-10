import React from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StockCountGroupSummaryDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  useGetStockCountQueue: vi.fn(),
  useGetStockCountSummary: vi.fn(),
  useSearchStockCountGroups: vi.fn(),
  searchStockCountGroups: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStockCountQueue: mocks.useGetStockCountQueue,
  useGetStockCountSummary: mocks.useGetStockCountSummary,
  useSearchStockCountGroups: mocks.useSearchStockCountGroups,
  searchStockCountGroups: mocks.searchStockCountGroups,
}));

const { useStockCountSession } = await import("../useStockCountSession");

function item(productGroupId: number, reason = "Nunca contado"): StockCountGroupSummaryDto {
  return {
    productGroupId,
    name: `PRODUTO ${productGroupId}`,
    stock: 3,
    variationsWithStock: 1,
    stockCost: 10,
    upToDate: false,
    band: reason === "Estoque fantasma" ? "Anomaly" : "NeverCounted",
    reason,
  };
}

function setup(path = "/estoque/conferencia") {
  const location = memoryLocation({ path, record: true });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <Router hook={location.hook} searchHook={location.searchHook}>
        {children}
      </Router>
    </QueryClientProvider>
  );
  return { ...renderHook(() => useStockCountSession(), { wrapper }), location };
}

describe("useStockCountSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetStockCountQueue.mockReturnValue({
      data: {
        items: [item(1, "Estoque fantasma"), item(2), item(3), item(4), item(5)],
        totalPending: 40,
        departments: [],
      },
      isLoading: false,
      isError: false,
      isFetching: false,
    });
    mocks.useGetStockCountSummary.mockReturnValue({ data: undefined });
    mocks.useSearchStockCountGroups.mockReturnValue({ data: undefined, isFetching: false });
  });

  afterEach(() => localStorage.clear());

  it("o cartão é o primeiro da fila, com o motivo, e o 'a seguir' mostra os três próximos", () => {
    const { result } = setup();

    expect(result.current.currentGroupId).toBe(1);
    expect(result.current.currentReason).toBe("Estoque fantasma");
    expect(result.current.upNext.map((next) => next.productGroupId)).toEqual([2, 3, 4]);
  });

  it("gravou: o próximo aparece na hora, sem esperar a fila nova", () => {
    const { result } = setup();

    act(() => result.current.onCounted(1));

    expect(result.current.currentGroupId).toBe(2);
    expect(result.current.pendingCount).toBe(39);
  });

  it("com a fila nova, o total do servidor vale sozinho: o contado não é descontado duas vezes", () => {
    const { result, rerender } = setup();

    act(() => result.current.onCounted(1));
    expect(result.current.pendingCount).toBe(39);

    // A gravação invalida a fila; a nova já vem sem o 1 e com o total menor.
    mocks.useGetStockCountQueue.mockReturnValue({
      data: { items: [item(2), item(3), item(4), item(5)], totalPending: 39, departments: [] },
      isLoading: false,
      isError: false,
      isFetching: false,
    });
    rerender();

    expect(result.current.pendingCount).toBe(39);
    expect(result.current.currentGroupId).toBe(2);
  });

  it("pular manda o produto para a lista de excluídos e o guarda no aparelho", () => {
    const { result } = setup();

    act(() => result.current.skip());

    expect(result.current.skippedCount).toBe(1);
    expect(mocks.useGetStockCountQueue).toHaveBeenLastCalledWith(
      expect.objectContaining({ excludeGroupIds: [1] }),
    );
    expect(localStorage.getItem("uaus.admin.conferencia.pulados")).toContain("[1]");

    act(() => result.current.clearSkipped());
    expect(mocks.useGetStockCountQueue).toHaveBeenLastCalledWith(
      expect.objectContaining({ excludeGroupIds: [] }),
    );
  });

  it("o produto do link passa na frente; o 'Voltar à fila' só o dispensa e limpa a URL", () => {
    const { result, location } = setup("/estoque/conferencia?produto=77");

    expect(result.current.currentGroupId).toBe(77);
    expect(result.current.isPinned).toBe(true);
    expect(result.current.currentReason).toBeUndefined();

    act(() => result.current.skip());

    expect(result.current.currentGroupId).toBe(1);
    expect(result.current.skippedCount).toBe(0);
    expect(location.history?.at(-1)).toBe("/estoque/conferencia");
  });

  it("o produto do link, contado e pedido de novo pelo link, volta ao cartão", () => {
    const { result, location } = setup("/estoque/conferencia?produto=77");

    act(() => result.current.onCounted(77));
    expect(result.current.currentGroupId).toBe(1);

    act(() => location.navigate("/estoque/conferencia?produto=77"));
    expect(result.current.currentGroupId).toBe(77);
  });

  it("o departamento escolhido vai para a fila e fica guardado no aparelho", () => {
    const { result } = setup();

    act(() => result.current.setDepartmentId(3));

    expect(mocks.useGetStockCountQueue).toHaveBeenLastCalledWith(
      expect.objectContaining({ departmentId: 3 }),
    );
    expect(localStorage.getItem("uaus.admin.conferencia.departamento")).toBe("3");
  });

  describe("câmera", () => {
    it("um produto com o código: abre o cartão e fecha a câmera", async () => {
      mocks.searchStockCountGroups.mockResolvedValue([item(55)]);
      const { result } = setup();

      let feedback: Awaited<ReturnType<typeof result.current.onScan>> | undefined;
      await act(async () => {
        feedback = await result.current.onScan("7891234567890");
      });

      expect(feedback).toEqual({ tone: "success", message: "PRODUTO 55", close: true });
      expect(result.current.currentGroupId).toBe(55);
    });

    it("código repetido em dois cadastros vira busca para a pessoa escolher", async () => {
      mocks.searchStockCountGroups.mockResolvedValue([item(55), item(56)]);
      const { result } = setup();

      await act(async () => {
        await result.current.onScan("789");
      });

      expect(result.current.searchTerm).toBe("789");
      expect(result.current.currentGroupId).toBe(1);
    });

    it("código desconhecido avisa sem fechar a câmera", async () => {
      mocks.searchStockCountGroups.mockResolvedValue([]);
      const { result } = setup();

      let feedback: Awaited<ReturnType<typeof result.current.onScan>> | undefined;
      await act(async () => {
        feedback = await result.current.onScan("000");
      });

      expect(feedback).toEqual({ tone: "error", message: "Nenhum produto com o código 000." });
    });
  });
});
