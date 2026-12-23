import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Trocas e vales nas telas do admin (22/12/2026). Só a rede é dublada. */
const api = vi.hoisted(() => ({
  useGetSaleDetails: vi.fn(),
  useGetCompanySettings: vi.fn(() => ({ data: undefined })),
  useGetStoreCredits: vi.fn(),
  useGetStoreCreditSummary: vi.fn(),
  createSaleReturn: vi.fn(),
  undoSaleReturn: vi.fn(),
}));
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  ...api,
}));

const { SaleReturnModal } = await import("../SaleReturnModal");
const { SaleDetailsModal } = await import("../SaleDetailsModal");
const { StoreCreditsTab } = await import("../StoreCreditsTab");

const show = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const ITEM = {
  id: 501,
  productId: 7,
  productName: "Fone",
  quantity: 2,
  unitPrice: 15,
  subtotal: 30,
  paidAmount: 30,
  returnedQuantity: 0,
  returnedAmount: 0,
};
const SALE = {
  id: 1945,
  createdAt: "2026-12-10T10:00:00",
  total: 30,
  discount: 0,
  items: [ITEM],
  returns: [],
};

const CREDIT = {
  id: 1,
  code: "TR2345",
  amount: 15,
  status: "Redeemed",
  statusName: "Usado",
  saleId: 1945,
  issuedAt: "2026-12-11T10:00:00",
  closedAt: "2026-12-12T10:00:00",
  redeemedSaleId: 1950,
  redeemedAmount: 15,
  refundedAmount: 0,
};

beforeEach(() => vi.clearAllMocks());

describe("SaleReturnModal", () => {
  it("escolhe a quantidade e o motivo, e mostra o código do vale", async () => {
    api.useGetSaleDetails.mockReturnValue({ data: SALE, isFetching: false });
    api.createSaleReturn.mockResolvedValue({
      id: 1,
      saleId: 1945,
      storeCredit: { code: "TR2345", amount: 15, issuedAt: "2026-12-22T10:00:00" },
    });
    show(<SaleReturnModal saleId={1945} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Devolver mais uma unidade de Fone" }));
    fireEvent.click(screen.getByRole("radio", { name: "Defeito" }));
    fireEvent.click(screen.getByRole("button", { name: "Gerar vale" }));

    expect(await screen.findByText("TR2345")).toBeTruthy();
    // Defeito sugere perda, sem o operador escolher.
    expect(api.createSaleReturn.mock.calls[0][0].items).toEqual([
      { saleItemId: 501, quantity: 1, reason: 1, destination: 2 },
    ]);
  });
});

describe("SaleDetailsModal com devolução e vale", () => {
  it("marca o item, separa o vale do desconto e desfaz a devolução", async () => {
    api.undoSaleReturn.mockResolvedValue(undefined);
    api.useGetSaleDetails.mockReturnValue({
      data: {
        ...SALE,
        total: 10,
        discount: 20,
        storeCreditDiscount: 20,
        storeCredits: [{ ...CREDIT, code: "TR9999", redeemedAmount: 20 }],
        returnSituation: "Partial",
        items: [{ ...ITEM, returnedQuantity: 1 }],
        returns: [
          {
            id: 77,
            kind: "Return",
            status: "Confirmed",
            occurredAt: "2026-12-11T10:00:00",
            amount: 15,
            canUndo: true,
            storeCredit: { code: "TR2345", statusName: "Em aberto" },
            items: [{ productId: 7, productName: "Fone", quantity: 1, reasonName: "Defeito" }],
          },
        ],
      },
      isLoading: false,
    });
    show(<SaleDetailsModal open onOpenChange={vi.fn()} saleId={1945} onReturnSale={vi.fn()} />);

    expect(screen.getByText("1 de 2 devolvidos")).toBeTruthy();
    expect(screen.queryByText("Desconto")).toBeNull();
    expect(screen.getByText("Vale-troca")).toBeTruthy();
    expect(screen.getByText("TR9999")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(api.undoSaleReturn).toHaveBeenCalledWith(77));
  });
});

describe("StoreCreditsTab", () => {
  it("mostra quanto está em aberto, onde o vale foi usado, e abre as vendas", () => {
    api.useGetStoreCreditSummary.mockReturnValue({
      data: { openCount: 3, openAmount: 120, refundedLast30Days: 50 },
    });
    api.useGetStoreCredits.mockReturnValue({ data: { data: [CREDIT], total: 1 }, isPending: false });
    const onViewSale = vi.fn();
    show(<StoreCreditsTab onViewSale={onViewSale} />);

    expect(screen.getByText(/R\$\s120,00/)).toBeTruthy();
    expect(screen.getByText("Usado na venda #1950 em 12/12/2026")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Usado na venda #1950" }));
    expect(onViewSale).toHaveBeenCalledWith(1950);
  });
});
