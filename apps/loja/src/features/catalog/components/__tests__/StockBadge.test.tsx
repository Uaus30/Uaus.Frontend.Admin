import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { STOREFRONT_STOCK_BADGE } from "@workspace/api-client-react";
import { isOutOfStock } from "../../lib/stock";
import { StockBadge } from "../StockBadge";

afterEach(() => cleanup());

describe("StockBadge", () => {
  it("pinta 'Últimas unidades' e 'Último disponível' pelo nome do enum, como o backend serializa", () => {
    render(<StockBadge badge="LastUnits" />);
    expect(screen.getByText("Últimas unidades")).toBeTruthy();
    cleanup();

    render(<StockBadge badge="LastUnit" />);
    expect(screen.getByText("Último disponível")).toBeTruthy();
  });

  it("diz quantas restam quando a API manda o número, que só vem de 1 a 3", () => {
    render(<StockBadge badge="LastUnits" quantity={3} />);
    expect(screen.getByText("Apenas 3 disponíveis")).toBeTruthy();
    cleanup();

    render(<StockBadge badge="LastUnits" quantity={2} />);
    expect(screen.getByText("Apenas 2 disponíveis")).toBeTruthy();
    cleanup();

    // Uma só já tem frase própria; "Apenas 1 disponíveis" não é português.
    render(<StockBadge badge="LastUnit" quantity={1} />);
    expect(screen.getByText("Último disponível")).toBeTruthy();
  });

  it("não vira selo no produto sem estoque, que leva a marca d'água na foto", () => {
    render(<StockBadge badge="OutOfStock" />);
    expect(screen.queryByTestId("stock-badge")).toBeNull();
    expect(isOutOfStock("OutOfStock")).toBe(true);
    expect(isOutOfStock("LastUnit")).toBe(false);
    expect(isOutOfStock(undefined)).toBe(false);
  });

  it("aceita também o código numérico", () => {
    render(<StockBadge badge={STOREFRONT_STOCK_BADGE.LastUnit} />);

    expect(screen.getByText("Último disponível")).toBeTruthy();
  });

  it("não renderiza nada sem tag — nem para backend anterior ao campo", () => {
    // `None`, ausente e lixo: os três são "sem tag". Um selo vazio no canto do
    // card seria pior que nenhum.
    render(<StockBadge badge="None" />);
    expect(screen.queryByTestId("stock-badge")).toBeNull();

    render(<StockBadge badge={undefined} />);
    expect(screen.queryByTestId("stock-badge")).toBeNull();

    render(<StockBadge badge="Qualquer" />);
    expect(screen.queryByTestId("stock-badge")).toBeNull();
  });
});
