import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductDetailMenu } from "../ProductDetailMenu";

function renderMenu(overrides: Partial<React.ComponentProps<typeof ProductDetailMenu>> = {}) {
  const props = {
    productName: "CANECA",
    activePromotionId: null,
    onStockCount: vi.fn(),
    onHistory: vi.fn(),
    onPromotion: vi.fn(),
    onSpotlight: vi.fn(),
    onDelete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  render(<ProductDetailMenu {...props} />);
  // O Radix abre o menu no pointerdown, não no click.
  fireEvent.pointerDown(
    screen.getByLabelText("Ações do produto"),
    new PointerEvent("pointerdown", { ctrlKey: false, button: 0 }),
  );
  return props;
}

const itens = () => screen.getAllByRole("menuitem").map((item) => item.textContent?.trim());

describe("ProductDetailMenu — o menu de ações do detalhe do produto (20/12/2026)", () => {
  afterEach(cleanup);

  it("tem os mesmos itens da listagem, menos o Editar (a pessoa já está nele)", async () => {
    renderMenu();

    await screen.findByRole("menuitem", { name: /corrigir estoque/i });
    expect(itens()).toEqual([
      "Corrigir estoque",
      "Histórico",
      "Cadastrar promoção",
      "Banner de novidade",
      "Excluir",
    ]);
  });

  it("com promoção valendo, o item vira 'Editar promoção' e ganha o banner promocional", async () => {
    renderMenu({ activePromotionId: 31 });

    await screen.findByRole("menuitem", { name: /editar promoção/i });
    expect(itens()).toContain("Banner promocional");
    expect(itens()).not.toContain("Cadastrar promoção");
  });

  it("cada item chama o seu comando", async () => {
    const props = renderMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /histórico/i }));

    expect(props.onHistory).toHaveBeenCalledTimes(1);
    expect(props.onStockCount).not.toHaveBeenCalled();
  });

  it("o banner pede o tipo escolhido", async () => {
    const props = renderMenu({ activePromotionId: 31 });

    fireEvent.click(await screen.findByRole("menuitem", { name: /banner promocional/i }));

    expect(props.onSpotlight).toHaveBeenCalledWith("offer");
  });

  it("sem o onSpotlight, os banners não aparecem", async () => {
    renderMenu({ onSpotlight: undefined });

    await screen.findByRole("menuitem", { name: /histórico/i });
    expect(itens().some((item) => item?.startsWith("Banner"))).toBe(false);
  });

  it("Excluir pede confirmação e só exclui depois dela", async () => {
    const props = renderMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /excluir/i }));
    expect(props.onDelete).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(props.onDelete).toHaveBeenCalledTimes(1));
  });
});
