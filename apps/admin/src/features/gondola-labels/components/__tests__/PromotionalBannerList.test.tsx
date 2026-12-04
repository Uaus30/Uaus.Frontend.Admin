import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ShelfPrice } from "@workspace/core";
import { PromotionalBannerList } from "../PromotionalBannerList";
import type { PromotionalBannerDraft } from "../../promotional-banner";

function rascunho(patch?: Partial<PromotionalBannerDraft>): PromotionalBannerDraft {
  return {
    productId: 1,
    productGroupId: null,
    catalogName: "COPO AMERICANO",
    catalogPrice: 12.5,
    name: "",
    priceInput: null,
    copies: 1,
    ...patch,
  };
}

/** Régua de mentira: 4mm por caractere, ~21 por linha nos 84,7mm do nome. */
const regua = (texto: string) => texto.length * 4;

function renderList(overrides: Partial<Parameters<typeof PromotionalBannerList>[0]> = {}) {
  const props = {
    items: [] as PromotionalBannerDraft[],
    title: "",
    onTitleChange: vi.fn(),
    shelfOf: (item: PromotionalBannerDraft): ShelfPrice => ({ kind: "regular", price: item.catalogPrice }),
    priceInputOf: () => "12,50",
    onUpdate: vi.fn(),
    onRemove: vi.fn(),
    onClear: vi.fn(),
    bannerCount: 0,
    onPrint: vi.fn(),
    measureName: regua,
    ...overrides,
  };
  render(<PromotionalBannerList {...props} />);
  return props;
}

describe("PromotionalBannerList", () => {
  it("lista vazia: diz o que fazer, e Imprimir e Limpar ficam desligados", () => {
    renderList();

    expect(screen.getByText("Busque e adicione os produtos. Cada um vira um banner.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Imprimir/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Limpar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("cada produto tem nome, preço e cópias; o resumo conta banners e folhas", () => {
    const props = renderList({
      items: [rascunho(), rascunho({ productId: 2, catalogName: "ESMALTE", copies: 6 })],
      bannerCount: 7,
    });

    expect(screen.getByText("7 banners · 2 folhas")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Imprimir 7 banners" }));
    expect(props.onPrint).toHaveBeenCalledTimes(1);

    const nomes = screen.getAllByLabelText("Nome no banner");
    expect(nomes[1].getAttribute("placeholder")).toBe("ESMALTE");
    fireEvent.change(nomes[1], { target: { value: "Esmalte Risqué" } });
    expect(props.onUpdate).toHaveBeenCalledWith(1, { name: "Esmalte Risqué" });

    const precos = screen.getAllByLabelText("Preço (R$)");
    expect((precos[0] as HTMLInputElement).value).toBe("12,50");
    fireEvent.change(precos[0], { target: { value: "9,9" } });
    expect(props.onUpdate).toHaveBeenCalledWith(0, { priceInput: "9,9" });

    fireEvent.change(screen.getAllByLabelText("Cópias")[0], { target: { value: "3" } });
    expect(props.onUpdate).toHaveBeenCalledWith(0, { copies: 3 });

    fireEvent.click(screen.getByRole("button", { name: "Tirar ESMALTE da folha" }));
    expect(props.onRemove).toHaveBeenCalledWith(1);
  });

  it("o título da faixa é um só e tem 'PROMOÇÃO' de placeholder", () => {
    const props = renderList();
    const titulo = screen.getByLabelText("Título do banner");

    expect(titulo.getAttribute("placeholder")).toBe("PROMOÇÃO");
    fireEvent.change(titulo, { target: { value: "Oferta" } });
    expect(props.onTitleChange).toHaveBeenCalledWith("Oferta");
  });

  it("avisa quando o nome que vai sair passa de duas linhas no banner", () => {
    renderList({
      items: [
        rascunho({ catalogName: "FORMA REDONDA ANTIADERENTE PRETA 24CM" }),
        rascunho({ productId: 2, catalogName: "X", name: "FORMA REDONDA ANTIADERENTE PRETA 26CM" }),
        rascunho({ productId: 3, catalogName: "FORMA REDONDA ANTIADERENTE PRETA 28CM", name: "FORMA 28CM" }),
      ],
      bannerCount: 3,
    });

    expect(screen.getByText(/O nome do cadastro passa de duas linhas/)).toBeTruthy();
    expect(screen.getByText(/Este nome passa de duas linhas/)).toBeTruthy();
    // O terceiro foi encurtado no campo: o do cadastro não importa mais.
    expect(screen.getAllByText(/passa de duas linhas/)).toHaveLength(2);
  });

  it("um banner só: o resumo fala no singular", () => {
    renderList({ items: [rascunho()], bannerCount: 1 });

    expect(screen.getByText("1 banner · 1 folha")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Imprimir 1 banner" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });
});
