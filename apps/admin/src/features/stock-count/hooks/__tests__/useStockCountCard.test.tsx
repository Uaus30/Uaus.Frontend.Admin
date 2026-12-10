import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getGetStockCountGroupQueryKey,
  getGetStockCountsQueryKey,
  type StockCountGroupDto,
  type StockCountGroupResultDto,
} from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  useGetStockCountGroup: vi.fn(),
  registerGroupStockCount: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStockCountGroup: mocks.useGetStockCountGroup,
  registerGroupStockCount: mocks.registerGroupStockCount,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useStockCountCard, describeResult } = await import("../useStockCountCard");

const caneca: StockCountGroupDto = {
  productGroupId: 12,
  name: "CANECA",
  upToDate: false,
  variations: [
    { productId: 101, name: "AZUL", stock: 4, price: 20, status: "Active", upToDate: false },
    { productId: 102, name: "ROSA", stock: 2, price: 20, status: "Active", upToDate: false },
  ],
};

function resultado(diferencas: Array<[number, number]>): StockCountGroupResultDto {
  return {
    productGroupId: 12,
    countedAt: "2026-12-10T10:00:00",
    group: { ...caneca, upToDate: true },
    items: diferencas.map(([productId, difference], index) => ({
      productId,
      productName: `CANECA ${productId}`,
      stockCountId: index + 1,
      previousStock: 4,
      countedStock: 4 + difference,
      difference,
    })),
  };
}

function setup(onCounted = vi.fn()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const hook = renderHook(({ id }) => useStockCountCard(id, onCounted), {
    wrapper,
    initialProps: { id: 12 as number | null },
  });
  return { ...hook, onCounted, invalidate };
}

describe("useStockCountCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetStockCountGroup.mockReturnValue({
      data: caneca,
      isLoading: false,
      isError: false,
      isFetching: false,
    });
  });

  it("tudo bate: o Conferir grava direto, sem passar pela revisão", async () => {
    mocks.registerGroupStockCount.mockResolvedValue(
      resultado([
        [101, 0],
        [102, 0],
      ]),
    );
    const { result, onCounted, invalidate } = setup();

    act(() => {
      result.current.setCounted(101, "4");
      result.current.setCounted(102, "2");
    });
    act(() => result.current.check());

    await waitFor(() => expect(onCounted).toHaveBeenCalledWith(12));
    expect(result.current.step).toBe("count");
    expect(mocks.registerGroupStockCount).toHaveBeenCalledWith(
      12,
      [
        { productId: 101, countedQuantity: 4, expectedStock: 4, notes: null },
        { productId: 102, countedQuantity: 2, expectedStock: 2, notes: null },
      ],
      "Conference",
    );
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Estoque confere" }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetStockCountsQueryKey() });
  });

  it("algo difere: vai para a revisão e só grava com o porquê", async () => {
    mocks.registerGroupStockCount.mockResolvedValue(
      resultado([
        [101, -1],
        [102, 0],
      ]),
    );
    const { result, onCounted } = setup();

    act(() => {
      result.current.setCounted(101, "3");
      result.current.setCounted(102, "2");
    });
    act(() => result.current.check());

    expect(result.current.step).toBe("review");
    expect(mocks.registerGroupStockCount).not.toHaveBeenCalled();
    expect(result.current.canRegister).toBe(false);

    act(() => result.current.register());
    expect(mocks.registerGroupStockCount).not.toHaveBeenCalled();

    act(() => result.current.setReason(101, "not-found"));
    act(() => result.current.register());

    await waitFor(() => expect(onCounted).toHaveBeenCalledWith(12));
    expect(mocks.registerGroupStockCount.mock.calls[0]![1]![0]).toEqual({
      productId: 101,
      countedQuantity: 3,
      expectedStock: 4,
      notes: "Não encontrado",
    });
  });

  it("recontar volta ao campo com os números preservados", () => {
    const { result } = setup();

    act(() => {
      result.current.setCounted(101, "9");
      result.current.setCounted(102, "2");
    });
    act(() => result.current.check());
    act(() => result.current.recount());

    expect(result.current.step).toBe("count");
    expect(result.current.drafts[101]?.counted).toBe("9");
  });

  it("sem número numa variação com saldo, o Conferir não faz nada", () => {
    const { result } = setup();

    act(() => result.current.setCounted(101, "4"));
    act(() => result.current.check());

    expect(result.current.canCheck).toBe(false);
    expect(result.current.step).toBe("count");
    expect(mocks.registerGroupStockCount).not.toHaveBeenCalled();
  });

  it("recusa do servidor (saldo mudou): relê o produto e volta a contar", async () => {
    mocks.registerGroupStockCount.mockRejectedValue(new Error("O saldo mudou"));
    const { result, onCounted, invalidate } = setup();

    act(() => {
      result.current.setCounted(101, "3");
      result.current.setCounted(102, "2");
    });
    act(() => result.current.check());
    act(() => result.current.setReason(101, "damaged"));
    act(() => result.current.register());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })),
    );
    expect(result.current.step).toBe("count");
    expect(onCounted).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetStockCountGroupQueryKey() });
  });

  it("outro produto no cartão zera o rascunho", () => {
    const { result, rerender } = setup();

    act(() => result.current.setCounted(101, "7"));
    rerender({ id: 13 });

    expect(result.current.drafts).toEqual({});
    expect(result.current.step).toBe("count");
  });
});

describe("describeResult", () => {
  it("diz o que foi lançado: baixa na falta, entrada na sobra", () => {
    expect(
      describeResult(
        resultado([
          [101, -2],
          [102, 1],
        ]),
      ).description,
    ).toBe(
      "CANECA: falta de 2 un. (baixa de inventário) e sobra de 1 un. (entrada de ajuste). O saldo agora é o contado.",
    );
  });
});
