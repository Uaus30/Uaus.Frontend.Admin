import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_STATUS } from "@workspace/api-client-react";
import type { ProductTableFiltersProps } from "../ProductTableFilters";

/**
 * A busca pela câmera da listagem de produtos (30/09/2026).
 *
 * O diálogo real precisa de câmera; aqui ele é dublado e o teste chama direto o
 * `onDetected` que a tela entrega a ele.
 */

const scanner = vi.hoisted(() => ({
  onDetected: null as null | ((code: string) => unknown),
  canUseCamera: vi.fn(() => true),
}));

// O leitor mora no kit desde 07/10/2026: dubla só ele, o resto do kit é o real.
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  BarcodeScannerDialog: (props: { open: boolean; onDetected: (code: string) => unknown }) => {
    scanner.onDetected = props.open ? props.onDetected : null;
    return null;
  },
  canUseCamera: scanner.canUseCamera,
}));

const { ProductTableFilters } = await import("../ProductTableFilters");

function renderFilters(overrides: Partial<ProductTableFiltersProps> = {}) {
  const props = {
    search: "",
    setSearch: vi.fn(),
    departmentId: 4,
    setDepartmentId: vi.fn(),
    departments: [],
    categoryId: 9,
    setCategoryId: vi.fn(),
    categories: [],
    status: undefined,
    setStatus: vi.fn(),
    statusOptions: [],
    onResetFilters: vi.fn(),
    ...overrides,
  };
  render(<ProductTableFilters {...props} />);
  return props;
}

describe("ProductTableFilters — câmera", () => {
  beforeEach(() => {
    scanner.onDetected = null;
    scanner.canUseCamera.mockReturnValue(true);
  });

  it("o código lido vai para a busca e limpa os outros filtros", () => {
    // Pedido do dono: com o produto na mão, "nenhum produto" porque ele está
    // inativo ou noutra categoria é resposta errada.
    const props = renderFilters();

    fireEvent.click(screen.getByRole("button", { name: /código de barras, com a câmera/i }));
    const feedback = scanner.onDetected?.("7891234567895");

    // Fecha a câmera (e vibra) pelo retorno: a cada produto, toca-se no botão de novo.
    expect(feedback).toMatchObject({ tone: "success", close: true });

    expect(props.setSearch).toHaveBeenCalledWith("7891234567895");
    expect(props.setStatus).toHaveBeenCalledWith(undefined);
    expect(props.setDepartmentId).toHaveBeenCalledWith(undefined);
    expect(props.setCategoryId).toHaveBeenCalledWith(undefined);
  });

  it("sem câmera no navegador, o botão não aparece", () => {
    scanner.canUseCamera.mockReturnValue(false);
    renderFilters();

    expect(screen.queryByRole("button", { name: /código de barras, com a câmera/i })).toBeNull();
  });
});

describe("ProductTableFilters — no celular, os selects atrás do botão Filtros", () => {
  it("o botão conta os filtros escolhidos, e o Ativo agora é um deles", () => {
    // departamento 4 e categoria 9 escolhidos, status em "todos".
    renderFilters();
    expect(screen.getByRole("button", { name: "Filtros (2)" })).toBeTruthy();
    cleanup();

    renderFilters({ status: PRODUCT_STATUS.Active });
    expect(screen.getByRole("button", { name: "Filtros (3)" })).toBeTruthy();
  });

  it("sem filtro nenhum, 'Limpar filtros' não aparece; com o status escolhido, sim", () => {
    const semFiltro = { departmentId: undefined, categoryId: undefined };
    renderFilters(semFiltro);
    expect(screen.queryByRole("button", { name: /limpar filtros/i })).toBeNull();
    cleanup();

    renderFilters({ ...semFiltro, status: PRODUCT_STATUS.Active });
    expect(screen.getByRole("button", { name: /limpar filtros/i })).toBeTruthy();
  });

  it("abre e fecha os selects", () => {
    renderFilters();
    const botao = screen.getByRole("button", { name: /^Filtros/ });
    const selects = document.getElementById("product-filter-selects")!;

    expect(botao.getAttribute("aria-expanded")).toBe("false");
    expect(selects.className).toContain("hidden");

    fireEvent.click(botao);

    expect(botao.getAttribute("aria-expanded")).toBe("true");
    expect(selects.className).not.toMatch(/(^|\s)hidden(\s|$)/);
  });
});
