import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ useGetCustomerProfileReport: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetCustomerProfileReport: mocks.useGetCustomerProfileReport,
}));

const { useCustomerProfileReport } = await import("../useCustomerProfileReport");

describe("useCustomerProfileReport", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 6, 10, 0));
    mocks.useGetCustomerProfileReport.mockReset();
    mocks.useGetCustomerProfileReport.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it("começa no mês corrente e não insiste quando o servidor recusa", () => {
    renderHook(() => useCustomerProfileReport());

    expect(mocks.useGetCustomerProfileReport).toHaveBeenLastCalledWith(
      { from: "2026-12-01", to: "2026-12-06" },
      { query: { retry: false } },
    );
  });

  it("trocar o atalho troca o período consultado", () => {
    const { result } = renderHook(() => useCustomerProfileReport());

    act(() => result.current.setPreset("last-month"));

    expect(result.current.period).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(mocks.useGetCustomerProfileReport).toHaveBeenLastCalledWith(
      { from: "2026-11-01", to: "2026-11-30" },
      { query: { retry: false } },
    );
  });

  it("tentar de novo consulta outra vez", () => {
    const refetch = vi.fn();
    mocks.useGetCustomerProfileReport.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    });
    const { result } = renderHook(() => useCustomerProfileReport());

    act(() => result.current.retry());

    expect(result.current.isError).toBe(true);
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
