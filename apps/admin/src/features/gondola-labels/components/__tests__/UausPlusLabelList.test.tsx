import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PromotionRule, ShelfPrice } from "@workspace/core";
import { UausPlusLabelList } from "../UausPlusLabelList";
import type { StickerDraft } from "../../sticker-list";

function rascunho(patch?: Partial<StickerDraft>): StickerDraft {
  return {
    productId: 1,
    productGroupId: null,
    catalogName: "LUMINÁRIA DE MESA",
    catalogPrice: 39.9,
    name: "",
    priceInput: null,
    copies: 1,
    ...patch,
  };
}

/** O produto 2 está em relâmpago; o resto, no preço de tabela. */
const precoDeAgora = (item: StickerDraft): ShelfPrice =>
  item.productId === 2
    ? { kind: "unit", price: 29.9, referencePrice: item.catalogPrice, promotion: {} as PromotionRule }
    : { kind: "regular", price: item.catalogPrice };

function renderList(overrides: Partial<Parameters<typeof UausPlusLabelList>[0]> = {}) {
  const props = {
    items: [] as StickerDraft[],
    title: "",
    onTitleChange: vi.fn(),
    shelfOf: precoDeAgora,
    priceInputOf: (item: StickerDraft) => item.priceInput ?? "39,90",
    onUpdate: vi.fn(),
    onRemove: vi.fn(),
    onClear: vi.fn(),
    count: 0,
    onPrint: vi.fn(),
    ...overrides,
  };
  render(<UausPlusLabelList {...props} />);
  return props;
}

describe("UausPlusLabelList", () => {
  it("lista vazia: diz o que fazer, e Imprimir e Limpar ficam desligados", () => {
    renderList();

    expect(screen.getByText("Busque e adicione os produtos. Cada um vira uma etiqueta.")).toBeTruthy();
    expect(screen.getByText("Nenhuma etiqueta na folha.")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Imprimir/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Limpar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("o título é um só, com 'Uaus+' de placeholder", () => {
    const props = renderList();
    const titulo = screen.getByLabelText("Título da etiqueta");

    expect(titulo.getAttribute("placeholder")).toBe("Uaus+");
    fireEvent.change(titulo, { target: { value: "Uaus+ Casa" } });
    expect(props.onTitleChange).toHaveBeenCalledWith("Uaus+ Casa");
  });

  it("cada produto tem preço e cópias; o resumo conta etiquetas e folhas de 36", () => {
    const props = renderList({
      items: [rascunho(), rascunho({ productId: 3, catalogName: "VASO", copies: 36 })],
      count: 37,
    });

    expect(screen.getByText("37 etiquetas · 2 folhas")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Imprimir 37 etiquetas" }));
    expect(props.onPrint).toHaveBeenCalledTimes(1);

    const precos = screen.getAllByLabelText("Preço (R$)");
    expect((precos[0] as HTMLInputElement).value).toBe("39,90");
    fireEvent.change(precos[1], { target: { value: "49,9" } });
    expect(props.onUpdate).toHaveBeenCalledWith(1, { priceInput: "49,9" });

    const copias = screen.getAllByLabelText("Cópias");
    expect(copias[0].getAttribute("max")).toBe("99");
    fireEvent.change(copias[0], { target: { value: "4" } });
    expect(props.onUpdate).toHaveBeenCalledWith(0, { copies: 4 });

    fireEvent.click(screen.getByRole("button", { name: "Tirar VASO da folha" }));
    expect(props.onRemove).toHaveBeenCalledWith(1);
  });

  it("o nome é editável, com o do cadastro de placeholder e no máximo 24 letras", () => {
    const props = renderList({ items: [rascunho()], count: 1 });
    const nome = screen.getByLabelText("Nome na etiqueta");

    expect(nome.getAttribute("placeholder")).toBe("LUMINÁRIA DE MESA");
    expect(nome.getAttribute("maxlength")).toBe("24");
    fireEvent.change(nome, { target: { value: "Luminária" } });
    expect(props.onUpdate).toHaveBeenCalledWith(0, { name: "Luminária" });
  });

  it("avisa como sai o nome do cadastro longo demais, até alguém digitar outro", () => {
    renderList({
      items: [
        rascunho({ catalogName: "COPO TÉRMICO 473ML COM TAMPA" }),
        rascunho({ productId: 3, catalogName: "COPO TÉRMICO 473ML COM TAMPA ROSA", name: "Copo térmico" }),
      ],
      count: 2,
    });

    expect(screen.getAllByText(/sai cortado/)).toHaveLength(1);
    expect(screen.getByText(/"COPO TÉRMICO 473ML COM…"/)).toBeTruthy();
  });

  it("avisa que a etiqueta sai no de tabela só no produto em promoção e sem preço digitado", () => {
    renderList({
      items: [rascunho(), rascunho({ productId: 2, catalogName: "ABAJUR" })],
      count: 2,
    });
    expect(screen.getAllByText(/Em promoção agora/)).toHaveLength(1);
  });

  it("com o preço digitado, o aviso some", () => {
    renderList({ items: [rascunho({ productId: 2, priceInput: "29,90" })], count: 1 });

    expect(screen.queryByText(/Em promoção agora/)).toBeNull();
    expect(screen.getByText("1 etiqueta · 1 folha")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Imprimir 1 etiqueta" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });
});
