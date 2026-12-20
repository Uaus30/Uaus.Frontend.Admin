import type { ReactNode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CONSUMER, usePdvStore } from "@/stores/use-pdv-store";

const registerWriteOff = vi.fn();

vi.mock("@/services/stock-write-off.service", () => ({
  registerWriteOff: (...args: unknown[]) => registerWriteOff(...args),
}));

vi.mock("@/hooks/use-offline-pdv", () => ({
  useOfflinePdv: () => ({ online: true, hasLocalDatabase: true, refreshCounts: vi.fn() }),
}));

const { CartWriteOffDialog } = await import("../cart-write-off-dialog");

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

function renderDialog(backLabel?: string) {
  const onBack = vi.fn();
  const onClose = vi.fn();
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<CartWriteOffDialog open backLabel={backLabel} onBack={onBack} onClose={onClose} />, { wrapper });
  return { onBack, onClose };
}

const confirmButton = () => screen.getByRole("button", { name: /Confirmar baixa/ });
const reasons = () => within(screen.getByRole("radiogroup", { name: "Motivo da baixa" }));

describe("CartWriteOffDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("mostra o que sai do estoque, o que fica de fora e o aviso de que não é venda", () => {
    renderDialog();

    expect(screen.getByText("Não é venda: não entra no caixa nem gera comprovante.")).toBeTruthy();
    const itens = within(screen.getByRole("region", { name: "Itens da baixa" }));
    expect(itens.getByText("Copo de vidro")).toBeTruthy();
    expect(itens.getByText("2 un")).toBeTruthy();
    expect(screen.getByText("Fica de fora da baixa: o cliente.")).toBeTruthy();
  });

  it("nenhum motivo vem marcado, e o confirmar espera a escolha", () => {
    renderDialog();

    for (const option of reasons().getAllByRole("radio")) {
      expect(option.getAttribute("aria-checked")).toBe("false");
    }
    expect(confirmButton()).toHaveProperty("disabled", true);

    fireEvent.click(reasons().getByRole("radio", { name: "Perda" }));
    expect(confirmButton()).toHaveProperty("disabled", false);
  });

  it('"Voltar ao pagamento" volta sem gravar e esquece o motivo', () => {
    const { onBack } = renderDialog();

    fireEvent.click(reasons().getByRole("radio", { name: "Doação" }));
    fireEvent.click(screen.getByRole("button", { name: /Voltar ao pagamento/ }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(registerWriteOff).not.toHaveBeenCalled();
    expect(reasons().getByRole("radio", { name: "Doação" }).getAttribute("aria-checked")).toBe("false");
    expect(usePdvStore.getState().items).toHaveLength(1);
  });

  it('aberta pelas Ações da venda, o voltar diz "Voltar à venda" (20/12/2026)', () => {
    const { onBack } = renderDialog("Voltar à venda");

    expect(screen.queryByRole("button", { name: /Voltar ao pagamento/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Voltar à venda/ }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("acima do estoque, avisa e não deixa confirmar", () => {
    usePdvStore.setState({ items: [{ ...COPO, quantity: 5 }] });
    renderDialog();

    fireEvent.click(reasons().getByRole("radio", { name: "Consumo" }));

    expect(screen.getByRole("alert").textContent).toMatch(/acima do estoque/);
    expect(screen.getByText("5 un · estoque 3")).toBeTruthy();
    expect(confirmButton()).toHaveProperty("disabled", true);
  });
});
