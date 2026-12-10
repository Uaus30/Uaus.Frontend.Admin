import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { PdvRemindersDto } from "@workspace/api-client-react";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useCustomerDialog } from "../../hooks/use-customer-dialog";
import { useLoyaltyOffer, useRequestCheckout } from "../../hooks/use-loyalty-offer";
import { usePdvRemindersStore } from "../../hooks/use-pdv-reminders";
import { LoyaltyOfferDialog } from "../loyalty-offer-dialog";

const program: PdvRemindersDto = {
  loyaltyActive: true,
  stampMinimum: 10,
  stampsPerCard: 10,
  firstRewardAt: 5,
  firstRewardType: "Amount",
  firstRewardValue: 5,
};

const noCustomer = { customerId: null, name: "", document: "" };

/** Um carrinho com um item do preço pedido, vendendo. */
function cartOf(price: number) {
  const item = { id: "1", productId: 1, name: "BONECA", price, quantity: 1, discount: 0 };
  usePdvStore.setState({ items: [item] as never, status: "SELLING" });
}

/** O FINALIZAR do carrinho, com a mesma decisão, e a modal que ele abre. */
function Counter({ total }: { total: number }) {
  const requestCheckout = useRequestCheckout(total);
  return (
    <>
      <button type="button" onClick={requestCheckout}>
        FINALIZAR
      </button>
      <LoyaltyOfferDialog />
    </>
  );
}

const finalize = () => fireEvent.click(screen.getByRole("button", { name: "FINALIZAR" }));
const status = () => usePdvStore.getState().status;
const question = () => screen.queryByRole("dialog", { name: "Quer participar do cartão fidelidade?" });

describe("pergunta do cartão fidelidade no FINALIZAR", () => {
  beforeEach(() => {
    usePdvRemindersStore.setState({ reminders: program });
    usePdvStore.setState({
      items: [],
      status: "IDLE",
      globalDiscount: 0,
      coupon: null,
      consumer: noCustomer,
      editingSaleId: null,
      heldSales: [],
    });
    useCustomerDialog.setState({ open: false, mode: "search" });
    useLoyaltyOffer.getState().reset();
  });

  it("compra que ganha carimbo, sem cliente: pergunta antes do pagamento, com o cartão e o prêmio do 5º", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();

    expect(question()).not.toBeNull();
    expect(screen.getByText("Com 5 carimbos, ganha R$ 5,00 de desconto")).toBeTruthy();
    expect(screen.getByLabelText("1º carimbo: ganho agora")).toBeTruthy();
    expect(screen.getByLabelText("5º carimbo: prêmio")).toBeTruthy();
    expect(status()).toBe("SELLING");
  });

  it("abre com o foco na pergunta, e não no Sim: o Enter de um bipe não aceita a oferta", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();

    expect(document.activeElement).toBe(question());
    expect(document.activeElement).not.toBe(screen.getByRole("button", { name: "Sim, quer participar" }));
  });

  it("Não: segue para o pagamento, e a mesma venda não pergunta de novo", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.click(screen.getByRole("button", { name: "Não, seguir para o pagamento" }));
    expect(status()).toBe("CHECKOUT");

    // Voltou do pagamento para mexer no carrinho: o FINALIZAR vai direto.
    act(() => usePdvStore.getState().backToSelling());
    finalize();
    expect(status()).toBe("CHECKOUT");
    expect(question()).toBeNull();
  });

  it("Sim: abre a busca de cliente e, identificado o cliente, segue para o pagamento", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.click(screen.getByRole("button", { name: "Sim, quer participar" }));

    expect(useCustomerDialog.getState()).toMatchObject({ open: true, mode: "search" });
    expect(status()).toBe("SELLING");

    // O que o diálogo de cliente faz ao escolher (ou cadastrar) alguém.
    act(() => {
      usePdvStore.getState().setConsumer({ customerId: 3, name: "MARIA", document: "" });
      useCustomerDialog.getState().setOpen(false);
    });

    expect(status()).toBe("CHECKOUT");
  });

  it("Sim, e a busca fecha sem cliente: volta para a venda, e o próximo FINALIZAR pergunta de novo", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.click(screen.getByRole("button", { name: "Sim, quer participar" }));
    act(() => useCustomerDialog.getState().setOpen(false));

    expect(status()).toBe("SELLING");
    finalize();
    expect(question()).not.toBeNull();
  });

  it("Esc volta para a venda sem decidir nada", () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.keyDown(question()!, { key: "Escape" });

    expect(question()).toBeNull();
    expect(status()).toBe("SELLING");
    expect(useLoyaltyOffer.getState().declined).toBe(false);
  });

  it("não pergunta: cliente já identificado, programa desligado, compra abaixo do mínimo ou reedição", () => {
    const cases: Array<() => void> = [
      () => usePdvStore.setState({ consumer: { customerId: 3, name: "MARIA", document: "" } }),
      () => usePdvRemindersStore.setState({ reminders: { ...program, loyaltyActive: false } }),
      () =>
        usePdvStore.setState({
          items: [{ id: "1", productId: 1, name: "BALA", price: 2, quantity: 1, discount: 0 }] as never,
        }),
      () => usePdvStore.setState({ editingSaleId: 9 }),
    ];

    for (const arrange of cases) {
      cartOf(15);
      usePdvStore.setState({ consumer: noCustomer, editingSaleId: null });
      usePdvRemindersStore.setState({ reminders: program });
      arrange();
      const { unmount } = render(<Counter total={15} />);

      finalize();

      expect(question()).toBeNull();
      expect(status()).toBe("CHECKOUT");
      unmount();
    }
  });

  it('o "Não" vale só para a venda: o carrinho que esvazia volta a perguntar', () => {
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.click(screen.getByRole("button", { name: "Não, seguir para o pagamento" }));
    act(() => usePdvStore.setState({ items: [], status: "IDLE" }));
    expect(useLoyaltyOffer.getState().declined).toBe(false);

    act(() => cartOf(20));
    finalize();
    expect(question()).not.toBeNull();
  });

  it('o "Não" não passa para a venda retomada no "Pausar a atual e continuar"', () => {
    cartOf(20);
    const waiting = usePdvStore.getState().holdSale()!;
    cartOf(15);
    render(<Counter total={15} />);

    finalize();
    fireEvent.click(screen.getByRole("button", { name: "Não, seguir para o pagamento" }));
    act(() => usePdvStore.getState().backToSelling());

    // O que as vendas em espera fazem: pausa a atual e retoma a outra na mesma
    // jogada, sem render no meio — o carrinho nunca aparece vazio na tela.
    act(() => {
      usePdvStore.getState().holdSale();
      usePdvStore.getState().resumeHeldSale(waiting.id);
    });

    finalize();
    expect(question()).not.toBeNull();
  });
});
