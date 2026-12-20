import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { useRecentProducts } from "../useRecentProducts";

const getDashboardRecentProducts = vi.fn();

vi.mock("@/features/dashboard/api", () => ({
  getDashboardRecentProducts: (...args: unknown[]) => getDashboardRecentProducts(...args),
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function response(hasMore: boolean) {
  return {
    startDate: "2026-11-21T00:00:00",
    endDate: "2026-12-20T00:00:00",
    days: 30,
    totalProducts: 0,
    hasMore,
    products: [],
  };
}

describe("useRecentProducts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("abre com os 10 últimos produtos da janela de 30 dias, a mesma dos campeões", async () => {
    getDashboardRecentProducts.mockResolvedValue(response(true));
    const { result } = renderHook(() => useRecentProducts(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.recent).toBeDefined());

    expect(getDashboardRecentProducts).toHaveBeenCalledWith({ days: 30, take: 10 });
    expect(result.current.canShowMore).toBe(true);
    expect(result.current.canShowLess).toBe(false);
  });

  it("Ver mais acrescenta 10, e Ver só os 10 volta ao início", async () => {
    getDashboardRecentProducts.mockResolvedValue(response(true));
    const { result } = renderHook(() => useRecentProducts(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.recent).toBeDefined());

    act(() => result.current.showMore());
    await waitFor(() => expect(getDashboardRecentProducts).toHaveBeenLastCalledWith({ days: 30, take: 20 }));
    expect(result.current.canShowLess).toBe(true);

    act(() => result.current.showLess());
    // A lista de 10 já está em cache: voltar a ela não pede de novo.
    await waitFor(() => expect(result.current.canShowLess).toBe(false));
    expect(result.current.canShowMore).toBe(true);
  });

  it("sem mais produtos no servidor, não oferece Ver mais", async () => {
    getDashboardRecentProducts.mockResolvedValue(response(false));
    const { result } = renderHook(() => useRecentProducts(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.recent).toBeDefined());

    expect(result.current.canShowMore).toBe(false);
  });
});
