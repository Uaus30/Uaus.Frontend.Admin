// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { usePdvStore } from "./use-pdv-store";

/** O vale-troca no carrinho (22/12/2026). */
const PRODUCT = { productId: 1, name: "Fone", price: 30, quantity: 1, discount: 0, availableStock: 9 };
const VALE = { code: "TR2345", amount: 50 };
const store = () => usePdvStore.getState();

describe("vale-troca no carrinho", () => {
  beforeEach(() => {
    store().cancelSale();
    usePdvStore.setState({ heldSales: [] });
  });

  it("abate do total, e o que cobre a compra deixa zero a pagar", () => {
    store().addItem(PRODUCT);
    store().applyStoreCredit({ code: "TR2345", amount: 20 });
    expect(store().getTotal()).toBe(10);
    expect(store().getTotalBeforeCredits()).toBe(30);

    store().applyStoreCredit({ code: "TR9999", amount: 50 });
    expect(store().getTotal()).toBe(0);
  });

  it("o mesmo código duas vezes conta uma só", () => {
    store().applyStoreCredit(VALE);
    store().applyStoreCredit(VALE);
    expect(store().storeCredits).toEqual([VALE]);

    store().removeStoreCredit(VALE.code);
    expect(store().storeCredits).toEqual([]);
  });

  it("venda enviada e sem resposta: o vale não sai nem entra até o servidor responder", () => {
    store().addItem(PRODUCT);
    store().applyStoreCredit(VALE);
    store().setCreditAwaiting(true);

    store().removeStoreCredit(VALE.code);
    store().applyStoreCredit({ code: "TR9999", amount: 5 });
    expect(store().storeCredits).toEqual([VALE]);
    expect(JSON.parse(localStorage.getItem("pdv-current-sale") ?? "{}").creditAwaiting).toBe(true);

    store().cancelSale();
    expect(store().creditAwaiting).toBe(false);
  });

  it("acompanha a venda pausada e não vaza para a seguinte", () => {
    store().addItem(PRODUCT);
    store().applyStoreCredit(VALE);
    store().holdSale("Maria");
    expect(store().storeCredits).toEqual([]);

    store().resumeHeldSale(store().heldSales[0].id);
    expect(store().storeCredits).toEqual([VALE]);

    store().finishSale();
    expect(store().storeCredits).toEqual([]);
  });
});
