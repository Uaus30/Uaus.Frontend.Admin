import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { PdvRemindersDto } from "@workspace/api-client-react";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useCustomerDialog } from "../../hooks/use-customer-dialog";
import { usePdvRemindersStore } from "../../hooks/use-pdv-reminders";
import { PdvCartReminder } from "../pdv-cart-reminder";

const natal: PdvRemindersDto = {
  loyaltyActive: true,
  stampMinimum: 10,
  voucher: { campaignId: 7, campaignName: "NATAL2026", value: 5, minimumPurchase: 30 },
};

/** Um carrinho com um item do preço pedido. */
function cartOf(price: number) {
  const item = { id: "1", productId: 1, name: "BONECA", price, quantity: 1, discount: 0 };
  usePdvStore.setState({ items: [item] as never, globalDiscount: 0, coupon: null });
}

describe("lembrete do balcão", () => {
  beforeEach(() => {
    usePdvRemindersStore.setState({ reminders: natal });
    usePdvStore.setState({
      items: [],
      globalDiscount: 0,
      coupon: null,
      consumer: { customerId: null, name: "", document: "" },
      editingSaleId: null,
    });
    useCustomerDialog.setState({ open: false });
  });

  it("carrinho vazio: nada", () => {
    render(<PdvCartReminder total={0} />);

    expect(screen.queryByRole("region", { name: "Lembrete da venda" })).toBeNull();
  });

  it("passou do mínimo do carimbo: oferecer o cartão, e o botão abre a busca de cliente", () => {
    cartOf(15);
    render(<PdvCartReminder total={15} />);

    expect(screen.getByText("Ofereça o cartão fidelidade")).toBeTruthy();
    expect(screen.queryByText(/vale/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Identificar cliente/ }));
    expect(useCustomerDialog.getState()).toMatchObject({ open: true, mode: "search" });
  });

  it("passou também do mínimo do vale: o cartão cresce com o vale", () => {
    cartOf(45.9);
    render(<PdvCartReminder total={45.9} />);

    expect(screen.getByText("Ofereça o cartão fidelidade")).toBeTruthy();
    expect(screen.getByText("Esta compra dá R$ 5,00 de desconto para a próxima compra")).toBeTruthy();
  });

  it("com o cupom do vale começando num ano à frente, a frase diz o ano", () => {
    usePdvRemindersStore.setState({
      reminders: { ...natal, voucher: { ...natal.voucher!, redeemFrom: "2099-01-01T00:00:00" } },
    });
    cartOf(45.9);
    render(<PdvCartReminder total={45.9} />);

    expect(screen.getByText("Esta compra dá R$ 5,00 de desconto para 2099")).toBeTruthy();
  });

  it("cliente identificado: o cartão sai, o vale fica", () => {
    cartOf(45.9);
    render(<PdvCartReminder total={45.9} />);

    act(() => usePdvStore.setState({ consumer: { customerId: 3, name: "MARIA", document: "" } }));

    expect(screen.queryByText("Ofereça o cartão fidelidade")).toBeNull();
    expect(screen.getByText("Esta compra dá R$ 5,00 de desconto para a próxima compra")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("reedição de venda: nada", () => {
    cartOf(45.9);
    usePdvStore.setState({ editingSaleId: 9 });
    render(<PdvCartReminder total={45.9} />);

    expect(screen.queryByRole("region", { name: "Lembrete da venda" })).toBeNull();
  });
});
