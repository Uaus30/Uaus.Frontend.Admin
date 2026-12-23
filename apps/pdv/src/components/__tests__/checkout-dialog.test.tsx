import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckoutState } from "@/hooks/use-checkout";
import { useLeftoverChoice } from "@/features/pdv/hooks/use-store-credit";
import { EMPTY_CONSUMER, usePdvStore } from "@/stores/use-pdv-store";
import { CheckoutDialog } from "../checkout-dialog";

/**
 * O checkout no celular (07/10/2026): o confirmar numa barra presa ao pé, com o
 * total. O estado do checkout é dublado — as contas dele têm teste próprio
 * (`use-checkout`); aqui importa onde cada coisa aparece.
 */
function makeCheckout(overrides: Partial<CheckoutState> = {}): CheckoutState {
  return {
    paymentMethods: [{ id: 1, name: "Dinheiro", installments: [] }],
    payments: [{ paymentMethodId: 1, amount: 25, installmentNumber: 1 }],
    splitPayment: false,
    amountReceived: "",
    setAmountReceived: vi.fn(),
    paidAmount: 25,
    remainingAmount: 0,
    feeAmount: 0,
    cashPayment: { paymentMethodId: 1, amount: 25, installmentNumber: 1 },
    change: 0,
    cashShortfall: 0,
    togglePaymentMethod: vi.fn(),
    updatePaymentAmount: vi.fn(),
    updatePaymentInstallment: vi.fn(),
    toggleSplitPayment: vi.fn(),
    ...overrides,
  } as unknown as CheckoutState;
}

function renderCheckout(compact: boolean, onConfirmPayment = vi.fn()) {
  render(
    <CheckoutDialog
      open
      onOpenChange={vi.fn()}
      consumer={EMPTY_CONSUMER}
      setConsumer={vi.fn()}
      total={25}
      checkout={makeCheckout()}
      savingSale={false}
      onConfirmPayment={onConfirmPayment}
      compact={compact}
    />,
  );
  return { onConfirmPayment };
}

describe("CheckoutDialog", () => {
  it("no celular, o confirmar fica na barra presa ao pé, junto do total", () => {
    const { onConfirmPayment } = renderCheckout(true);

    const confirmar = screen.getAllByRole("button", { name: /Confirmar Pagamento/ });
    expect(confirmar).toHaveLength(1);
    const barra = confirmar[0].parentElement!;
    expect(barra.className).toContain("sticky");
    expect(barra.textContent).toMatch(/Total\s*R\$\s25,00/);

    fireEvent.click(confirmar[0]);
    expect(onConfirmPayment).toHaveBeenCalledTimes(1);
  });

  it("no celular, o valor recebido não abre o teclado sozinho", () => {
    renderCheckout(true);

    const recebido = screen.getByPlaceholderText("R$ 0,00");
    expect(document.activeElement).not.toBe(recebido);
    expect(recebido.getAttribute("inputmode")).toBe("decimal");
  });

  it("no balcão, como sempre: o confirmar no fim da coluna e o recebido com o cursor", () => {
    renderCheckout(false);

    const confirmar = screen.getByRole("button", { name: /Confirmar Pagamento/ });
    expect(confirmar.parentElement!.className).not.toContain("sticky");
    expect(document.activeElement).toBe(screen.getByPlaceholderText("R$ 0,00"));
  });

  describe("É sua primeira compra aqui?", () => {
    function renderAsking(firstPurchase: boolean | null, onFirstPurchaseChange = vi.fn()) {
      render(
        <CheckoutDialog
          open
          onOpenChange={vi.fn()}
          consumer={{ ...EMPTY_CONSUMER, firstPurchase }}
          setConsumer={vi.fn()}
          total={25}
          checkout={makeCheckout()}
          savingSale={false}
          onConfirmPayment={vi.fn()}
          asksFirstPurchase
          onFirstPurchaseChange={onFirstPurchaseChange}
        />,
      );
      return { onFirstPurchaseChange };
    }

    it("sem resposta, o confirmar espera e a dica diz por quê", () => {
      const { onFirstPurchaseChange } = renderAsking(null);

      expect(screen.getByRole("button", { name: /Confirmar Pagamento/ })).toHaveProperty("disabled", true);
      expect(screen.getByText(/o pagamento espera a resposta/)).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: /Primeira compra/ }));
      expect(onFirstPurchaseChange).toHaveBeenCalledWith(true);
    });

    it('"Já comprou aqui" também é resposta: o confirmar libera', () => {
      renderAsking(false);

      expect(screen.getByRole("button", { name: /Já comprou aqui/ }).getAttribute("aria-pressed")).toBe(
        "true",
      );
      expect(screen.getByRole("button", { name: /Confirmar Pagamento/ })).toHaveProperty("disabled", false);
      expect(screen.queryByText(/o pagamento espera a resposta/)).toBeNull();
    });

    it("onde o servidor responde sozinho, não pergunta", () => {
      renderCheckout(false);

      expect(screen.queryByText("É sua primeira compra aqui?")).toBeNull();
    });
  });

  describe("baixa pelo carrinho (06/12/2026)", () => {
    it('"Não é venda? Registrar como baixa" aparece só quando há para onde ir', () => {
      renderCheckout(false);
      expect(screen.queryByRole("button", { name: /Registrar como baixa/ })).toBeNull();
    });

    it("o link troca a tela sem confirmar nada", () => {
      const onRegisterWriteOff = vi.fn();
      const onConfirmPayment = vi.fn();
      render(
        <CheckoutDialog
          open
          onOpenChange={vi.fn()}
          consumer={EMPTY_CONSUMER}
          setConsumer={vi.fn()}
          total={25}
          checkout={makeCheckout()}
          savingSale={false}
          onConfirmPayment={onConfirmPayment}
          onRegisterWriteOff={onRegisterWriteOff}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: /Não é venda\? Registrar como baixa/ }));

      expect(onRegisterWriteOff).toHaveBeenCalledTimes(1);
      expect(onConfirmPayment).not.toHaveBeenCalled();
    });
  });

  describe("com vale-troca (22/12/2026)", () => {
    const pay = (credit: number) => {
      usePdvStore.setState({
        items: [
          { id: "1", productId: 1, name: "Fone", price: 30, quantity: 1, discount: 0, availableStock: 9 },
        ],
        storeCredits: [{ code: "TR2345", amount: credit }],
      });
      render(
        <CheckoutDialog
          open
          onOpenChange={vi.fn()}
          consumer={EMPTY_CONSUMER}
          setConsumer={vi.fn()}
          total={usePdvStore.getState().getTotal()}
          checkout={makeCheckout()}
          savingSale={false}
          onConfirmPayment={vi.fn()}
        />,
      );
      return () => screen.getByRole("button", { name: /Confirmar Pagamento/ });
    };

    afterEach(() => {
      usePdvStore.setState({ items: [], storeCredits: [] });
      useLeftoverChoice.getState().reset();
    });

    it("vale que cobre tudo confirma sem forma de pagamento", () => {
      const confirm = pay(30);
      expect(screen.queryByText("Forma de Pagamento")).toBeNull();
      expect(confirm()).toHaveProperty("disabled", false);
    });

    it("vale menor deixa as formas de pagamento para a diferença", () => {
      pay(10);
      expect(screen.getByText("Forma de Pagamento")).toBeDefined();
    });

    it("a sobra em dinheiro pede a forma e a justificativa", () => {
      const confirm = pay(50);
      expect(confirm()).toHaveProperty("disabled", false);

      fireEvent.click(screen.getByRole("radio", { name: "Devolver em dinheiro" }));
      expect(confirm()).toHaveProperty("disabled", true);
      fireEvent.click(screen.getByRole("radio", { name: "Dinheiro" }));
      fireEvent.change(screen.getByLabelText("Justificativa"), { target: { value: "Não quis outro" } });
      expect(confirm()).toHaveProperty("disabled", false);
    });
  });
});
