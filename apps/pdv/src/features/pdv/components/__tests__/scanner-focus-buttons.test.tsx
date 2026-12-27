import type { ReactElement } from "react";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FontSizeControl } from "@/components/font-size-control";
import { FullscreenToggle } from "@/components/fullscreen-toggle";
import type { WriteOffDraftItem } from "@/lib/write-off-draft";
import { usePdvStore } from "@/stores/use-pdv-store";
import { clickLikeBrowser } from "@/test/click-like-browser";
import { renderWithHints } from "@/test/render-with-hints";
import { PdvCartTotals } from "../pdv-cart-totals";
import { PdvHeader } from "../pdv-header";
import { PdvMainMenu } from "../pdv-main-menu";
import { WriteOffItemsList } from "../write-off-items-list";

vi.mock("@/components/offline-status", () => ({ OfflineStatus: () => null }));

/**
 * O leitor digita onde o cursor estiver e termina com Enter. Estes são os botões
 * que ficavam com o cursor depois do clique (26/12/2026): cada bipe seguinte os
 * apertava de novo, e o produto não entrava. Os da linha do carrinho estão em
 * `pdv-cart-item.test.tsx`.
 */
describe("os botões do balcão devolvem o cursor ao campo do leitor", () => {
  const busca = () => screen.getByLabelText("busca");

  function renderBalcao(ui: ReactElement) {
    renderWithHints(
      <>
        <input aria-label="busca" data-scanner-field />
        {ui}
      </>,
    );
    busca().focus();
  }

  beforeEach(() => {
    // O jsdom não tem tela cheia: sem as duas propriedades o botão nem aparece.
    document.documentElement.requestFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
    Reflect.deleteProperty(document, "fullscreenElement");
    usePdvStore.setState({ globalDiscount: 0, items: [], fontScaleIndex: 1 });
  });

  it("tamanho do texto: um bipe não muda a letra", () => {
    renderBalcao(<FontSizeControl />);

    clickLikeBrowser(screen.getByRole("button", { name: "Aumentar o tamanho do texto" }));
    expect(document.activeElement).toBe(busca());
    clickLikeBrowser(screen.getByRole("button", { name: "Voltar ao tamanho padrão" }));
    expect(document.activeElement).toBe(busca());
    clickLikeBrowser(screen.getByRole("button", { name: "Diminuir o tamanho do texto" }));
    expect(document.activeElement).toBe(busca());
  });

  it("tela cheia", () => {
    renderBalcao(<FullscreenToggle />);

    clickLikeBrowser(screen.getByRole("button", { name: "Entrar em tela cheia" }));

    expect(document.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(busca());
  });

  it("calculadora e menu do cabeçalho", () => {
    const nada = vi.fn();
    renderBalcao(
      <PdvHeader
        session={null}
        isSessionFromCache={false}
        operatorName="Ana"
        onOpenHeldSales={nada}
        onSynced={nada}
        menu={
          <PdvMainMenu
            usesCashRegister={false}
            sessionId={null}
            onCloseRegister={nada}
            onStockWriteOff={nada}
            onSalesHistory={nada}
            onPerformance={nada}
            onHeldSales={nada}
            onPreferences={nada}
            onExit={nada}
          />
        }
      />,
    );

    const calculadora = document.querySelector<HTMLElement>(".lucide-calculator")!.closest("button")!;
    clickLikeBrowser(calculadora);
    expect(document.activeElement).toBe(busca());

    clickLikeBrowser(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("button", { name: /Histórico/ })).toBeTruthy();
    expect(document.activeElement).toBe(busca());
  });

  it("lixeira do desconto da venda", () => {
    usePdvStore.setState({ globalDiscount: 5 });
    renderBalcao(<PdvCartTotals subtotal={30} total={25} />);

    clickLikeBrowser(screen.getByRole("button"));

    expect(usePdvStore.getState().globalDiscount).toBe(0);
    expect(document.activeElement).toBe(busca());
  });

  it("baixa de estoque: o cursor fica no campo de produto do diálogo", () => {
    const item = { productId: 7, name: "Copo", barcode: "789", quantity: 2, availableStock: 5 };
    const onChangeQuantity = vi.fn();
    const onRemove = vi.fn();
    renderBalcao(
      <div role="dialog">
        <input aria-label="produto da baixa" data-scanner-field />
        <WriteOffItemsList
          items={[item as WriteOffDraftItem]}
          shortages={[]}
          onChangeQuantity={onChangeQuantity}
          onRemove={onRemove}
        />
      </div>,
    );
    const produto = screen.getByLabelText("produto da baixa");
    const [menos, mais, lixeira] = screen.getAllByRole("button");
    fireEvent.focus(screen.getByRole("spinbutton"));

    for (const button of [menos, mais, lixeira]) {
      clickLikeBrowser(button);
      expect(document.activeElement).toBe(produto);
    }
    expect(onChangeQuantity.mock.calls).toEqual([
      [7, 1],
      [7, 3],
    ]);
    expect(onRemove).toHaveBeenCalledWith(7);
  });
});
