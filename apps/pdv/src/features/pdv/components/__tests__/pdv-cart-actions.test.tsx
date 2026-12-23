import { screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PdvCartActionsCompact } from "../pdv-cart-actions";
import { renderWithHints } from "@/test/render-with-hints";

function props(overrides: Partial<Parameters<typeof PdvCartActionsCompact>[0]> = {}) {
  return {
    hasItems: true,
    editingSaleId: null,
    checkoutBlocked: false,
    onCheckout: vi.fn(),
    onDiscount: vi.fn(),
    onCoupon: vi.fn(),
    onHoldSale: vi.fn(),
    onCancelSale: vi.fn(),
    onWriteOff: vi.fn(),
    onCustomer: vi.fn(),
    ...overrides,
  };
}

/** Abre a gaveta da engrenagem e devolve o botão que a abriu. */
function openDrawer() {
  // Pelo aria-label: o `title` nativo saiu quando a dica virou tooltip do Radix.
  const gear = screen.getByRole("button", { name: "Mais ações da venda" });
  fireEvent.click(gear);
  return gear;
}

describe("PdvCartActionsCompact", () => {
  it("trava o FINALIZAR com a venda bloqueada (caixa fechado)", () => {
    const onCheckout = vi.fn();
    renderWithHints(<PdvCartActionsCompact {...props({ checkoutBlocked: true, onCheckout })} />);

    const finalizar = screen.getByRole("button", { name: /FINALIZAR/ });
    expect(finalizar).toHaveProperty("disabled", true);
    fireEvent.click(finalizar);
    expect(onCheckout).not.toHaveBeenCalled();
  });

  it("vale sem produto: o finalizar vira devolver em dinheiro, e o cupom abre com o carrinho vazio", () => {
    const onCheckout = vi.fn();
    const onCoupon = vi.fn();
    renderWithHints(
      <PdvCartActionsCompact {...props({ hasItems: false, hasStoreCredit: true, onCheckout, onCoupon })} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "DEVOLVER EM DINHEIRO" }));
    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: "CUPOM/VALE" }));

    expect(onCheckout).toHaveBeenCalled();
    expect(onCoupon).toHaveBeenCalled();
  });

  it("deve oferecer o Cliente na engrenagem, e trocar depois de identificado", () => {
    const onCustomer = vi.fn();
    const { unmount } = renderWithHints(<PdvCartActionsCompact {...props({ onCustomer })} />);
    openDrawer();

    fireEvent.click(screen.getByRole("button", { name: "Cliente (F2)" }));
    expect(onCustomer).toHaveBeenCalled();
    unmount();

    renderWithHints(<PdvCartActionsCompact {...props({ onCustomer, customerName: "Wagner" })} />);
    openDrawer();
    expect(screen.getByRole("button", { name: "Trocar cliente (F2)" })).toBeDefined();
    // Duas fileiras, não três: a gaveta tem a altura do rodapé do compacto.
    expect(
      screen.getByRole("dialog", { name: "Ações da venda" }).querySelector(".grid-cols-3"),
    ).not.toBeNull();
  });

  it("deve esconder os quatro botões até a engrenagem ser tocada", () => {
    renderWithHints(<PdvCartActionsCompact {...props()} />);

    // O finalizar continua à vista: é o que o compacto preserva.
    expect(screen.getByRole("button", { name: "FINALIZAR" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /DESCONTO/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "CANCELAR VENDA" })).toBeNull();

    openDrawer();

    expect(screen.getByRole("button", { name: /DESCONTO/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /CUPOM/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /PAUSAR/ })).toBeDefined();
    expect(screen.getByRole("button", { name: "CANCELAR VENDA" })).toBeDefined();
  });

  it("deve oferecer o botão BAIXA na gaveta, à vista e com o texto claro (20/12/2026)", () => {
    // A baixa pelo fluxo da venda vivia num link cinza do pagamento, que o
    // operador não via: agora é um botão da gaveta, ao lado de PAUSAR e CANCELAR.
    const config = props();
    renderWithHints(<PdvCartActionsCompact {...config} />);

    expect(screen.queryByRole("button", { name: /BAIXA/ })).toBeNull();
    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: /BAIXA/ }));

    expect(config.onWriteOff).toHaveBeenCalledTimes(1);
    // Fecha a gaveta antes de agir: a tela da baixa cobre o resumo.
    return waitFor(() => expect(screen.queryByRole("button", { name: /DESCONTO/ })).toBeNull());
  });

  it("deve travar a BAIXA sem itens e numa reedição de venda", () => {
    const vazio = props({ hasItems: false });
    const { unmount } = renderWithHints(<PdvCartActionsCompact {...vazio} />);
    openDrawer();
    expect(screen.getByRole("button", { name: /BAIXA/ })).toHaveProperty("disabled", true);
    unmount();

    // Reedição: a venda já existe na API, e cancelá-la é outro caminho.
    renderWithHints(<PdvCartActionsCompact {...props({ editingSaleId: 7 })} />);
    openDrawer();
    expect(screen.getByRole("button", { name: /BAIXA/ })).toHaveProperty("disabled", true);
  });

  it("deve pedir a confirmação em vez de cancelar direto", () => {
    const config = props();
    renderWithHints(<PdvCartActionsCompact {...config} />);

    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: "CANCELAR VENDA" }));

    // Quem cancela de fato é o painel, depois da confirmação: daqui sai só o pedido.
    expect(config.onCancelSale).toHaveBeenCalledTimes(1);
  });

  it("deve fechar a gaveta pelo x", async () => {
    renderWithHints(<PdvCartActionsCompact {...props()} />);

    openDrawer();
    fireEvent.click(screen.getByLabelText("Fechar ações da venda"));

    // `waitFor` porque a saída é animada (AnimatePresence): o nó só deixa o DOM
    // quando a animação termina.
    await waitFor(() => expect(screen.queryByRole("button", { name: /DESCONTO/ })).toBeNull());
  });

  it("deve fechar a gaveta ao apontar para fora dela", async () => {
    renderWithHints(
      <div>
        <PdvCartActionsCompact {...props()} />
        <main data-testid="fora">lista de itens</main>
      </div>,
    );

    openDrawer();
    fireEvent.pointerDown(screen.getByTestId("fora"));

    await waitFor(() => expect(screen.queryByRole("button", { name: /DESCONTO/ })).toBeNull());
  });

  it("deve fechar a gaveta com Escape", async () => {
    // A gaveta cobre o total da venda. Sem o Escape, o operador que a abriu por
    // engano fica sem o número que ele dita para o cliente.
    renderWithHints(<PdvCartActionsCompact {...props()} />);

    openDrawer();
    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("button", { name: /DESCONTO/ })).toBeNull());
  });

  it("deve deixar descartar a edição com o carrinho vazio, e só nela", () => {
    // Tirar todos os itens desabilitava a única saída da edição, e o caixa travava.
    const config = props({ hasItems: false, editingSaleId: 42 });
    const { unmount } = renderWithHints(<PdvCartActionsCompact {...config} />);
    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: "DESCARTAR EDIÇÃO" }));
    expect(config.onCancelSale).toHaveBeenCalledTimes(1);
    unmount();

    renderWithHints(<PdvCartActionsCompact {...props({ hasItems: false })} />);
    openDrawer();
    expect(screen.getByRole("button", { name: "CANCELAR VENDA" })).toHaveProperty("disabled", true);
  });

  it("não deve oferecer pausar durante a reedição de uma venda", () => {
    // Reedição mexe numa venda que já existe na API; pausá-la deixaria a fila
    // apontando para um registro que pode mudar por fora.
    renderWithHints(<PdvCartActionsCompact {...props({ editingSaleId: 42 })} />);

    openDrawer();

    expect(screen.getByRole("button", { name: /PAUSAR/ })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "DESCARTAR EDIÇÃO" })).toBeDefined();
  });
});
