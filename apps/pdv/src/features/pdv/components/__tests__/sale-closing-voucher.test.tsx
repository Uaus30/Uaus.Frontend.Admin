import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as renderBase, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ mark: vi.fn(), clear: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  markPdvVoucherHandedOut: mocks.mark,
  clearPdvVoucherHandout: mocks.clear,
}));

const { SaleClosingVoucher } = await import("../sale-closing-voucher");

/** A marca relê as vendas do período, para o Desempenho contar o vale. */
const render = (ui: ReactElement) =>
  renderBase(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const natal = {
  campaignId: 7,
  campaignName: "NATAL2026",
  value: 5,
  redeemFrom: "2027-01-01T00:00:00",
  redeemUntil: "2027-02-28T23:59:59",
  redeemMinimum: 30,
};
const toggle = () => screen.getByRole("button", { name: /Entreguei o vale/ });

describe("vale de volta na tela de encerramento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mark.mockResolvedValue(undefined);
    mocks.clear.mockResolvedValue(undefined);
  });

  it("lembra o vale com a nota de R$ 5 e a campanha", () => {
    const { container } = render(<SaleClosingVoucher voucher={natal} saleId={42} />);

    expect(screen.getByText("Entregue o vale de R$ 5,00")).toBeTruthy();
    expect(screen.getByText(/NATAL2026/)).toBeTruthy();
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/images/vale-5-reais.jpg");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  it("diz ao operador quando e com que compra o vale é aceito", () => {
    render(<SaleClosingVoucher voucher={natal} saleId={42} />);

    expect(screen.getByText("Para usar de 01/01 a 28/02/2027")).toBeTruthy();
    expect(screen.getByText("Na próxima compra a partir de R$ 30,00")).toBeTruthy();
  });

  it("sem cupom do vale ligado à campanha: não promete prazo", () => {
    const withoutCoupon = { ...natal, redeemFrom: null, redeemUntil: null, redeemMinimum: null };
    render(<SaleClosingVoucher voucher={withoutCoupon} saleId={42} />);

    expect(screen.getByText("Na próxima compra")).toBeTruthy();
    expect(screen.queryByText(/Para usar/)).toBeNull();
  });

  it("vale de outro valor fica com o ícone — a nota é a de R$ 5", () => {
    const { container } = render(<SaleClosingVoucher voucher={{ ...natal, value: 10 }} saleId={42} />);

    expect(screen.getByText("Entregue o vale de R$ 10,00")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it('"Entreguei o vale" grava a marca na venda; o segundo toque desfaz', async () => {
    render(<SaleClosingVoucher voucher={natal} saleId={42} />);

    fireEvent.click(toggle());
    await waitFor(() => expect(toggle().getAttribute("aria-pressed")).toBe("true"));
    expect(mocks.mark).toHaveBeenCalledWith(42, 7);

    fireEvent.click(toggle());
    await waitFor(() => expect(toggle().getAttribute("aria-pressed")).toBe("false"));
    expect(mocks.clear).toHaveBeenCalledWith(42);
  });

  it("a gravação falhou: avisa e não marca como entregue", async () => {
    mocks.mark.mockRejectedValue(new Error("rede"));
    render(<SaleClosingVoucher voucher={natal} saleId={42} />);

    fireEvent.click(toggle());

    expect((await screen.findByRole("alert")).textContent).toContain("Não deu para registrar");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  it("dois toques seguidos não gravam duas vezes", async () => {
    let finish: () => void = () => {};
    mocks.mark.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    render(<SaleClosingVoucher voucher={natal} saleId={42} />);

    fireEvent.click(toggle());
    fireEvent.click(toggle());
    finish();

    await waitFor(() => expect(toggle().getAttribute("aria-pressed")).toBe("true"));
    expect(mocks.mark).toHaveBeenCalledTimes(1);
    expect(mocks.clear).not.toHaveBeenCalled();
  });

  it("venda na fila sem internet: lembra igual, sem o botão, e diz que não fica registrado", () => {
    render(<SaleClosingVoucher voucher={natal} saleId={null} />);

    expect(screen.getByText("Entregue o vale de R$ 5,00")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/não fica registrada/)).toBeTruthy();
  });
});
