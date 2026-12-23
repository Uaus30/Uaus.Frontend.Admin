import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@workspace/ui";

/** Vale e devolução no balcão, tela por tela (22/12/2026). Só a rede é dublada. */
const api = vi.hoisted(() => ({
  lookupStoreCredit: vi.fn(),
  lookupPdvCoupon: vi.fn(),
  refundStoreCredit: vi.fn(),
  createSaleReturn: vi.fn(),
  undoSaleReturn: vi.fn(),
  useGetSaleDetails: vi.fn(),
}));
const restoreLocalStock = vi.hoisted(() => vi.fn());
const consumeLocalStock = vi.hoisted(() => vi.fn());

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  ...api,
}));
vi.mock("@/offline", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/offline")>()),
  restoreLocalStock,
  consumeLocalStock,
}));

const { ApiError, CASH_PAYMENT_METHOD_ID } = await import("@workspace/api-client-react");
const { usePdvStore } = await import("@/stores/use-pdv-store");
const { useOfflineStore } = await import("@/stores/use-offline-store");
const { useSaleReturnDialog, useStoreCreditRefundDialog } = await import("../../hooks/use-store-credit");
const { CouponDialog } = await import("../coupon-dialog");
const { StoreCreditRefundDialog } = await import("../store-credit-refund-dialog");
const { SaleReturnDialog } = await import("../sale-return-dialog");

const CASH = {
  id: CASH_PAYMENT_METHOD_ID,
  createdAt: "",
  updatedAt: null,
  name: "Dinheiro",
  isActive: true,
  installments: [],
};

function show(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>,
  );
}

const credits = () => usePdvStore.getState().storeCredits;

beforeEach(() => {
  vi.clearAllMocks();
  restoreLocalStock.mockResolvedValue(undefined);
  consumeLocalStock.mockResolvedValue(undefined);
  usePdvStore.setState({ items: [], storeCredits: [], editingSaleId: null });
  useOfflineStore.setState({ online: true });
  useSaleReturnDialog.setState({ open: false, saleId: null });
  useStoreCreditRefundDialog.setState({ open: false });
});

describe("o vale no campo de cupom", () => {
  const type = (code: string) => {
    fireEvent.change(screen.getByLabelText("Código do cupom ou vale-troca"), { target: { value: code } });
    fireEvent.click(screen.getByRole("button", { name: "CONSULTAR" }));
  };

  it("entra na venda na hora, mesmo digitado em minúsculas e sem produto", async () => {
    api.lookupStoreCredit.mockResolvedValue({ code: "TR2345", amount: 50 });
    const onOpenChange = vi.fn();
    show(<CouponDialog open onOpenChange={onOpenChange} />);

    type(" tr2345 ");

    await waitFor(() => expect(credits()).toEqual([{ code: "TR2345", amount: 50 }]));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(api.lookupPdvCoupon).not.toHaveBeenCalled();
  });

  it("vale já usado mostra a frase do servidor e não entra", async () => {
    api.lookupStoreCredit.mockRejectedValue(new ApiError("O vale TR2345 já foi usado em 20/12/2026.", 400));
    show(<CouponDialog open onOpenChange={vi.fn()} />);

    type("TR2345");

    expect((await screen.findByRole("alert")).textContent).toContain("já foi usado");
    expect(credits()).toEqual([]);
  });

  it("sem internet não consulta: diz que precisa de conexão", async () => {
    useOfflineStore.setState({ online: false });
    show(<CouponDialog open onOpenChange={vi.fn()} />);

    type("TR2345");

    expect((await screen.findByRole("alert")).textContent).toContain("Sem internet");
    expect(api.lookupStoreCredit).not.toHaveBeenCalled();
  });
});

describe("devolver o vale em dinheiro", () => {
  const confirm = () => screen.getByRole("button", { name: /^Devolver R\$/ });

  it("mostra o valor negativo e espera a forma e a justificativa", async () => {
    usePdvStore.setState({ storeCredits: [{ code: "TR2345", amount: 50 }] });
    useStoreCreditRefundDialog.setState({ open: true });
    api.refundStoreCredit.mockResolvedValue(undefined);
    const onRefunded = vi.fn();
    show(<StoreCreditRefundDialog paymentMethods={[CASH]} onRefunded={onRefunded} />);

    expect(screen.getByText(/^- R\$\s50,00$/)).toBeDefined();
    expect(confirm()).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByRole("radio", { name: "Dinheiro" }));
    expect(confirm()).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Justificativa"), { target: { value: "Não quis outro" } });
    fireEvent.click(confirm());

    await waitFor(() => expect(onRefunded).toHaveBeenCalled());
    expect(api.refundStoreCredit).toHaveBeenCalledWith("TR2345", {
      paymentMethodId: CASH.id,
      notes: "Não quis outro",
    });
    expect(credits()).toEqual([]);
  });

  it("com o segundo vale recusado, só o primeiro sai do carrinho", async () => {
    usePdvStore.setState({
      storeCredits: [
        { code: "TR2345", amount: 50 },
        { code: "TR9999", amount: 10 },
      ],
    });
    useStoreCreditRefundDialog.setState({ open: true });
    api.refundStoreCredit.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ApiError("Usado", 400));
    const onRefunded = vi.fn();
    show(<StoreCreditRefundDialog paymentMethods={[CASH]} onRefunded={onRefunded} />);

    fireEvent.click(screen.getByRole("radio", { name: "Dinheiro" }));
    fireEvent.change(screen.getByLabelText("Justificativa"), { target: { value: "Desistiu" } });
    fireEvent.click(confirm());

    await waitFor(() => expect(onRefunded).toHaveBeenCalled());
    expect(credits()).toEqual([{ code: "TR9999", amount: 10 }]);
  });
});

describe("trocar pelo histórico", () => {
  const SALE = {
    id: 1945,
    createdAt: "2026-12-10T10:00:00",
    total: 30,
    discount: 0,
    items: [
      {
        id: 501,
        productId: 7,
        productName: "Fone",
        quantity: 1,
        unitPrice: 30,
        paidAmount: 30,
        returnedQuantity: 0,
        returnedAmount: 0,
      },
    ],
    returns: [],
  };

  it("um item só já vem marcado: motivo, gerar vale e usar agora", async () => {
    api.useGetSaleDetails.mockReturnValue({ data: SALE, error: null, isFetching: false });
    api.createSaleReturn.mockResolvedValue({
      id: 1,
      saleId: 1945,
      storeCredit: { code: "TR2345", amount: 30, issuedAt: "2026-12-22T10:00:00" },
    });
    const onUseNow = vi.fn();
    show(<SaleReturnDialog onChanged={vi.fn()} onUseNow={onUseNow} />);
    act(() => useSaleReturnDialog.getState().show(1945));

    const generate = await screen.findByRole("button", { name: "Gerar vale" });
    expect(generate).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("radio", { name: "Não serviu ou não gostou" }));
    fireEvent.click(generate);

    fireEvent.click(await screen.findByRole("button", { name: "Usar agora" }));

    expect(api.createSaleReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        saleId: 1945,
        clientReference: expect.any(String),
        items: [{ saleItemId: 501, quantity: 1, reason: 2, destination: 1 }],
      }),
    );
    // A peça voltou para a prateleira: a base local acompanha.
    expect(restoreLocalStock).toHaveBeenCalledWith([{ productId: 7, quantity: 1 }]);
    expect(credits()).toEqual([{ code: "TR2345", amount: 30 }]);
    expect(onUseNow).toHaveBeenCalled();
  });

  it("defeito sugere perda, e a peça não volta ao estoque local", async () => {
    api.useGetSaleDetails.mockReturnValue({ data: SALE, error: null, isFetching: false });
    api.createSaleReturn.mockResolvedValue({ id: 1, saleId: 1945, storeCredit: null });
    show(<SaleReturnDialog onChanged={vi.fn()} onUseNow={vi.fn()} />);
    act(() => useSaleReturnDialog.getState().show(1945));

    fireEvent.click(await screen.findByRole("radio", { name: "Defeito" }));
    fireEvent.click(screen.getByRole("button", { name: "Gerar vale" }));

    await screen.findByText(/não há vale a gerar/);
    expect(api.createSaleReturn.mock.calls[0][0].items[0]).toMatchObject({ reason: 1, destination: 2 });
    expect(restoreLocalStock).toHaveBeenCalledWith([]);
  });

  it("desfazer tira da base local só a peça que tinha voltado ao estoque", async () => {
    const entry = {
      id: 77,
      kind: "Return",
      status: "Confirmed",
      occurredAt: "2026-12-22T10:00:00",
      amount: 30,
      canUndo: true,
      items: [
        { productId: 7, quantity: 1, reasonName: "Presente trocado", destination: "Stock" },
        { productId: 8, quantity: 1, reasonName: "Defeito", destination: "Loss" },
      ],
    };
    api.useGetSaleDetails.mockReturnValue({
      data: { ...SALE, returns: [entry] },
      error: null,
      isFetching: false,
    });
    api.undoSaleReturn.mockResolvedValue(undefined);
    show(<SaleReturnDialog onChanged={vi.fn()} onUseNow={vi.fn()} />);
    act(() => useSaleReturnDialog.getState().show(1945));

    fireEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    await waitFor(() => expect(consumeLocalStock).toHaveBeenCalledWith([{ productId: 7, quantity: 1 }]));
  });
});
