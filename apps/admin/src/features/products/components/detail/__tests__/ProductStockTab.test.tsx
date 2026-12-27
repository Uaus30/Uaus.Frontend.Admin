import React from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useProductStockEntries: vi.fn(),
  /** Guarda o `onValueChange` do seletor para disparar valores à mão. */
  aoTrocarVariacao: { atual: null as ((value: string) => void) | null },
}));

vi.mock("@/features/stock-entries/hooks/useProductStockEntries", () => ({
  useProductStockEntries: mocks.useProductStockEntries,
}));

// O "Corrigir estoque" relê o produto ao abrir; aqui ninguém abre, mas a
// consulta monta junto com a aba e não pode ir à rede.
vi.mock("@/services/products.service", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/products.service")>()),
  getProductById: vi.fn(async (id: number) => ({ id, stock: 4 })),
}));

// Só o seletor é dublado, e por um motivo: o Radix decide sozinho QUANDO avisar
// a mudança, e o que este teste protege é a reação da aba ao aviso — inclusive
// ao aviso com string vazia, que o Radix manda quando o `value` aponta para um
// item que ainda não montou.
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (value: string) => void;
    children: React.ReactNode;
  }) => {
    mocks.aoTrocarVariacao.atual = onValueChange;
    return (
      <div data-testid="seletor-variacao" data-value={value}>
        {children}
      </div>
    );
  },
  SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
}));

const { ProductStockTab } = await import("../ProductStockTab");

// Na ordem que `opcoesDeVariacao` entrega: id crescente, rótulo só com a
// configuração — o nome do produto está no título da tela.
const variacoes = [
  { id: 39, label: "12L, ORIGINAL" },
  { id: 41, label: "12L, MASTER" },
];

/** O que a aba recebe do hook de entradas; `extras` sobrescreve campo a campo. */
function stockEntries(extras: Record<string, unknown> = {}) {
  return {
    page: 1,
    setPage: vi.fn(),
    totalPages: 0,
    entriesData: { data: [], page: 1, limit: 20, total: 0, totalPages: 0 },
    isLoadingEntries: false,
    product: null,
    suppliers: [],
    selectedEntryId: null,
    detailsModalOpen: false,
    setDetailsModalOpen: vi.fn(),
    entryDetails: null,
    isLoadingDetails: false,
    openDetails: vi.fn(),
    deleteEntry: vi.fn(),
    newEntryModalOpen: false,
    setNewEntryModalOpen: vi.fn(),
    openNewEntry: vi.fn(),
    form: {
      entryDate: "2026-09-06",
      invoiceNumber: "",
      supplierId: "",
      quantity: "",
      unitCost: "",
      price: "",
      notes: "",
    },
    updateForm: vi.fn(),
    isSavingEntry: false,
    handleSaveEntry: vi.fn(),
    formatCurrency: (valor: number) => String(valor),
    formatShortDate: (valor: string) => valor,
    ...extras,
  };
}

/** O recebimento de uma compra, que abre a entrada preenchida. */
const PREFILL = {
  reference: "compra-7",
  supplierId: 1,
  quantity: 20,
  unitCost: 4.5,
  notes: "Recebimento da compra #7",
};

function renderTab(
  onSelectProduct: (id: number) => void,
  extras: Partial<React.ComponentProps<typeof ProductStockTab>> = {},
) {
  // A aba hospeda a contagem física, que invalida cache — sem o provider, o
  // `useQueryClient` dela derruba o render inteiro.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ProductStockTab
        productId={39}
        productName="BALDE DE PLASTICO [12L, ORIGINAL]"
        barcode="7908439800808"
        variationOptions={variacoes}
        onSelectProduct={onSelectProduct}
        {...extras}
      />
    </QueryClientProvider>,
  );
}

describe("ProductStockTab — seletor de variação", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.aoTrocarVariacao.atual = null;
    mocks.useProductStockEntries.mockReturnValue(stockEntries());
  });

  it("sobe a variação escolhida", () => {
    const onSelectProduct = vi.fn();
    renderTab(onSelectProduct);

    mocks.aoTrocarVariacao.atual?.("41");

    expect(onSelectProduct).toHaveBeenCalledWith(41);
  });

  it("IGNORA o aviso com valor vazio, que apagaria a variação já escolhida", () => {
    // Era o defeito: `Number("")` é 0, e 0 não é variação de ninguém. Quem abria
    // a aba já apontando para uma variação — o recebimento de uma compra —
    // acabava vendo as entradas de OUTRA, porque a escolha caía para o padrão.
    const onSelectProduct = vi.fn();
    renderTab(onSelectProduct);

    mocks.aoTrocarVariacao.atual?.("");
    mocks.aoTrocarVariacao.atual?.("abc");
    mocks.aoTrocarVariacao.atual?.("0");

    expect(onSelectProduct).not.toHaveBeenCalled();
    expect(screen.getByTestId("seletor-variacao").getAttribute("data-value")).toBe("39");
  });
});

describe("ProductStockTab — total do produto", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // A variação aberta (39) acabou de receber entrada: a leitura fresca diz 4,
    // e o que a tela carregou ainda diz 1.
    mocks.useProductStockEntries.mockReturnValue(
      stockEntries({ product: { id: 39, stock: 4, price: 10, costPrice: 5 } }),
    );
  });

  it("soma as variações, com o saldo fresco da que está aberta", () => {
    // 15/10/2026: é o número que o controle de estoque pelo grupo julga.
    renderTab(vi.fn(), {
      variationStocks: [
        { id: 39, stock: 1 },
        { id: 41, stock: 2 },
      ],
    });

    expect(screen.getByTestId("total-do-produto").textContent).toContain("6");
  });

  it("avisa o saldo e o preço frescos da variação aberta, para o formulário não ficar com os velhos", () => {
    const onFreshProduct = vi.fn();
    renderTab(vi.fn(), {
      variationStocks: [
        { id: 39, stock: 1 },
        { id: 41, stock: 2 },
      ],
      onFreshProduct,
    });

    expect(onFreshProduct).toHaveBeenCalledWith({ id: 39, stock: 4, price: 10 });
  });

  it("produto simples não mostra total", () => {
    renderTab(vi.fn(), { variationOptions: [], variationStocks: [] });

    expect(screen.queryByTestId("total-do-produto")).toBeNull();
  });
});

describe("ProductStockTab — da entrada para a compra (19/12/2026)", () => {
  const entrada = {
    id: 900,
    entryDate: "2026-11-05T00:00:00",
    supplierId: 1,
    supplierName: "Nossa Casa",
    invoiceNumber: "7591/003",
    totalAmount: 90,
    type: "Purchase",
    unitCost: 4.5,
    quantity: 20,
  };

  it("a entrada que veio de uma compra leva a ela em nova aba; a manual, não", () => {
    mocks.useProductStockEntries.mockReturnValue(
      stockEntries({
        entriesData: {
          // A API omite o `purchaseId` nulo, em vez de mandá-lo.
          data: [
            { ...entrada, purchaseId: 289 },
            { ...entrada, id: 901 },
          ],
          page: 1,
          limit: 20,
          total: 2,
          totalPages: 1,
        },
        totalPages: 1,
      }),
    );
    renderTab(vi.fn());

    const links = screen.getAllByRole("link", { name: /abrir a compra/i });
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toContain("Compra #289");
    expect(links[0].getAttribute("href")).toBe("/estoque/compras?compra=289");
    expect(links[0].getAttribute("target")).toBe("_blank");
  });
});

describe("ProductStockTab — entrada vinda da compra", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useProductStockEntries.mockReturnValue(
      stockEntries({ product: { id: 39, stock: 4, price: 10, costPrice: 5 } }),
    );
  });

  it("a entrada da compra abre preenchida, sem esperar conferência nenhuma (10/12/2026)", () => {
    renderTab(vi.fn(), { entryPrefill: PREFILL });

    expect(mocks.useProductStockEntries).toHaveBeenLastCalledWith(
      39,
      expect.objectContaining({ prefill: PREFILL }),
    );
    expect(screen.getByRole("button", { name: /Registrar Entrada/i }).hasAttribute("disabled")).toBe(false);
  });
});
