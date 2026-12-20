import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  announceReactivatedProducts,
  dismissReactivatedProducts,
  subscribeToReactivations,
} from "@/lib/product-reactivation";
import { ProductReactivationDialog } from "../product-reactivation-dialog";

describe("ProductReactivationDialog", () => {
  beforeEach(() => dismissReactivatedProducts());

  it("não aparece enquanto nenhuma entrada reativou produto", () => {
    render(<ProductReactivationDialog />);

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("diz qual produto voltou e de onde ele voltou", () => {
    render(<ProductReactivationDialog />);

    act(() =>
      announceReactivatedProducts([
        { productId: 10, productName: "BALDE PRETO 5L [PRETO]", previousStatus: "Inactive" },
      ]),
    );

    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.getByText("Produto reativado")).toBeTruthy();
    expect(screen.getByText("BALDE PRETO 5L [PRETO]")).toBeTruthy();
    expect(screen.getByText("era Inativo")).toBeTruthy();
  });

  it("repor o 'Sem estoque' não abre aviso, mas quem escuta fica sabendo", () => {
    // O status segue o saldo sozinho (19/12/2026): é rotina. O editor aberto, que
    // carregou "Sem estoque", ainda precisa trocar o dele.
    render(<ProductReactivationDialog />);
    const ouvinte = vi.fn();
    const cancelar = subscribeToReactivations(ouvinte);
    const produtos = [{ productId: 10, productName: "BALDE [PRETO]", previousStatus: "OutOfStock" }];

    act(() => announceReactivatedProducts(produtos));
    cancelar();

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(ouvinte).toHaveBeenCalledWith(produtos);
  });

  it("no plural quando a entrada reativou mais de um, e fecha no Entendi", () => {
    render(<ProductReactivationDialog />);

    act(() =>
      announceReactivatedProducts([
        { productId: 10, productName: "BALDE [PRETO]", previousStatus: "Inactive" },
        { productId: 11, productName: "BALDE [AZUL]", previousStatus: "Inactive" },
        { productId: 12, productName: "BALDE [VERDE]", previousStatus: "OutOfStock" },
      ]),
    );

    expect(screen.getByText("2 produtos reativados")).toBeTruthy();
    expect(screen.getAllByText("era Inativo")).toHaveLength(2);
    expect(screen.queryByText("BALDE [VERDE]")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});

describe("ProductReactivationDialog — o que muda para quem compra", () => {
  beforeEach(() => dismissReactivatedProducts());

  it("Inativo volta ao PDV e ao site", () => {
    render(<ProductReactivationDialog />);

    act(() =>
      announceReactivatedProducts([{ productId: 11, productName: "BACIA 1L", previousStatus: "Inactive" }]),
    );

    const aviso = screen.getByRole("alertdialog").textContent ?? "";
    expect(aviso).toContain("PDV");
    expect(aviso).toContain("site");
  });
});
