import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StockCountGroupDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({ useGetStockCountGroup: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetStockCountGroup: mocks.useGetStockCountGroup,
}));

const { ProductStockCountBanner } = await import("../ProductStockCountBanner");

function grupo(extras: Partial<StockCountGroupDto> = {}): StockCountGroupDto {
  return {
    productGroupId: 851,
    name: "CUMBUCA",
    upToDate: false,
    variations: [
      { productId: 1021, name: "CUMBUCA", stock: 3, price: 15, status: "Active", upToDate: false },
    ],
    ...extras,
  };
}

describe("ProductStockCountBanner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 10, 0));
  });

  afterEach(() => vi.useRealTimers());

  it("em dia: verde, com a data e até quando vale", () => {
    mocks.useGetStockCountGroup.mockReturnValue({
      data: grupo({
        upToDate: true,
        lastCountedAt: "2026-12-01T15:20:00",
        upToDateUntil: "2027-03-01T15:20:00",
      }),
    });
    render(<ProductStockCountBanner productGroupId={851} />);

    const tarja = screen.getByTestId("product-stock-count-banner");
    expect(tarja.textContent).toContain("Contado em 01/12 (há 9 dias) · em dia até 01/03");
    expect(tarja.className).toContain("emerald");
    expect(screen.getByRole("link", { name: /Contar agora/ }).getAttribute("href")).toBe(
      "/estoque/conferencia?produto=851",
    );
  });

  it("nunca contado com saldo: âmbar", () => {
    mocks.useGetStockCountGroup.mockReturnValue({ data: grupo() });
    render(<ProductStockCountBanner productGroupId={851} />);

    const tarja = screen.getByTestId("product-stock-count-banner");
    expect(tarja.textContent).toContain("Nunca contado");
    expect(tarja.className).toContain("amber");
  });

  it("venceu os 90 dias: âmbar, com a data da última contagem", () => {
    mocks.useGetStockCountGroup.mockReturnValue({ data: grupo({ lastCountedAt: "2026-08-01T09:00:00" }) });
    render(<ProductStockCountBanner productGroupId={851} />);

    expect(screen.getByTestId("product-stock-count-banner").textContent).toContain("passou dos 90 dias");
  });

  it("sem saldo e nunca contado não tem o que contar: a tarja não aparece", () => {
    mocks.useGetStockCountGroup.mockReturnValue({
      data: grupo({
        variations: [
          { productId: 1021, name: "CUMBUCA", stock: 0, price: 15, status: "OutOfStock", upToDate: false },
        ],
      }),
    });
    render(<ProductStockCountBanner productGroupId={851} />);

    expect(screen.queryByTestId("product-stock-count-banner")).toBeNull();
  });

  it("a resposta de outro produto (cache do anterior) não é mostrada", () => {
    mocks.useGetStockCountGroup.mockReturnValue({ data: grupo({ productGroupId: 9 }) });
    render(<ProductStockCountBanner productGroupId={851} />);

    expect(screen.queryByTestId("product-stock-count-banner")).toBeNull();
  });
});
