import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { CatalogProduct } from "../../types";
import { ProductCard } from "../ProductCard";

afterEach(() => cleanup());

const product: CatalogProduct = {
  productGroupId: 905,
  name: "CANECA",
  price: 25,
  hasVariations: false,
  categoryName: "Presentes",
  tags: [],
};

describe("ProductCard", () => {
  it("marca o produto sem estoque na foto e tira a chamada de venda do preço", () => {
    render(<ProductCard product={{ ...product, stockBadge: "OutOfStock" }} />);

    expect(screen.getByTestId("out-of-stock-watermark").textContent).toBe("Sem estoque");
    expect(screen.queryByTestId("stock-badge")).toBeNull();
    expect(screen.queryByText("Por apenas")).toBeNull();
    // Continua sendo um link para o detalhe: é por ele que se vê a foto e o preço.
    expect(screen.getByRole("link").getAttribute("href")).toBe("/produtos/905");
  });

  it("mostra a quantidade que a API mandou e nenhuma marca no produto com saldo", () => {
    render(<ProductCard product={{ ...product, stockBadge: "LastUnits", availableQuantity: 3 }} />);

    expect(screen.getByText("Apenas 3 disponíveis")).toBeTruthy();
    expect(screen.getByText("Por apenas")).toBeTruthy();
    expect(screen.queryByTestId("out-of-stock-watermark")).toBeNull();
  });
});
