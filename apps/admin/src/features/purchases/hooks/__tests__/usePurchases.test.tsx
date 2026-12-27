import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useGetPurchases: vi.fn(),
  receivePurchase: vi.fn(),
  navigate: vi.fn(),
  toast: vi.fn(),
  getPurchase: vi.fn(),
  // A prévia do cancelamento não vai à rede nos testes desta tela.
  useGetPurchaseReceiptCancellation: vi.fn(() => ({
    data: undefined,
    isLoading: true,
    isFetching: false,
    isError: false,
    error: null,
  })),
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("wouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("wouter")>()),
  useLocation: () => ["/estoque/compras", mocks.navigate],
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetPurchases: mocks.useGetPurchases,
  receivePurchase: mocks.receivePurchase,
  getPurchase: mocks.getPurchase,
  useGetPurchaseReceiptCancellation: mocks.useGetPurchaseReceiptCancellation,
}));

vi.mock("@/hooks/use-catalog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-catalog")>()),
  useAllSuppliers: () => ({ data: [] }),
}));

vi.mock("@/services/images.service", () => ({
  createImageFromFile: vi.fn(),
  downloadWebImageAsFile: vi.fn(),
}));

const { usePurchases, purchasesStatusParams, STATUS_FILTER_ALL, STATUS_FILTER_OPEN } =
  await import("../usePurchases");
const { dismissReactivatedProducts, subscribeToReactivations } = await import("@/lib/product-reactivation");
const { productStockTabPathname } = await import("@/features/products/product-detail-route");
const { CATALOG_KEYS } = await import("@/hooks/use-catalog");

const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

const createWrapper = (queryClient = createQueryClient()) => {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

/** Os parâmetros da última consulta feita pela tela. */
function lastQueryParams(): Record<string, unknown> {
  const calls = mocks.useGetPurchases.mock.calls;
  return calls[calls.length - 1][0] as Record<string, unknown>;
}

/** Uma compra em aberto, como a API a devolve. */
function compra(extras: Record<string, unknown> = {}) {
  return {
    id: 7,
    createdAt: "2026-09-12T10:00:00",
    updatedAt: null,
    supplierId: 1,
    supplierName: "Shopee",
    productName: "SACOLA REUTILIZÁVEL",
    purchaseDate: "2026-09-12T00:00:00",
    quantity: 20,
    grossTotal: 0,
    finalTotal: 90,
    unitGross: 0,
    unitFinal: 4.5,
    adjustmentPercent: 0,
    status: "InTransit",
    images: [],
    items: [],
    costSplitManual: false,
    ...extras,
  } as never;
}

describe("usePurchases — o caminho do 'Lançar recebimento'", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  it("compra com VARIAÇÕES abre o diálogo, e não o cadastro de produto novo", () => {
    // REGRESSÃO (dev, 12/09/2026): a compra do grupo 805 com quatro variações
    // caiu no cadastro em branco e gerou o grupo 885 — um produto novo, SEM
    // variações, com as 20 unidades entrando no lugar errado. O cabeçalho de uma
    // compra com grade não aponta para variação nenhuma; quem responde é o grupo.
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => {
      result.current.startReceive(
        compra({
          productId: null,
          productGroupId: 805,
          items: [
            {
              id: 6,
              productId: 964,
              productName: "SACOLA [ARARA]",
              quantity: 5,
              grossTotal: 0,
              finalTotal: 20,
              stock: 1,
              unitFinal: 4,
            },
            {
              id: 7,
              productId: 963,
              productName: "SACOLA [CACHORRO]",
              quantity: 5,
              grossTotal: 0,
              finalTotal: 20,
              stock: 1,
              unitFinal: 4,
            },
          ],
        }),
      );
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(result.current.receiving).not.toBeNull();
    expect(result.current.receiveForm.items).toHaveLength(2);
  });

  it("compra de produto NOVO continua abrindo o cadastro preenchido", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => {
      result.current.startReceive(compra({ productId: null, productGroupId: null }));
    });

    expect(mocks.navigate).toHaveBeenCalledWith("/produtos?compra=7");
    expect(result.current.receiving).toBeNull();
  });

  it("compra de UMA variação abre o diálogo, como sempre", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => {
      result.current.startReceive(compra({ productId: 963, productGroupId: 805 }));
    });

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(result.current.receiving).not.toBeNull();
  });

  it("o diálogo já vem com o nº da nota digitado na compra", () => {
    // É a mesma nota (24/09/2026): pedir de novo no recebimento seria digitar
    // duas vezes o que a compra já sabe. Continua editável.
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => {
      result.current.startReceive(compra({ productId: 963, productGroupId: 805, invoiceNumber: "NF 4521" }));
    });

    expect(result.current.receiveForm.invoiceNumber).toBe("NF 4521");
  });
});

describe("usePurchases — filtro Máximo 30 / Uaus+ (29/11/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  it("começa em todos os tipos e manda o tipo escolhido na consulta, voltando à primeira página", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });
    expect(lastQueryParams()).not.toHaveProperty("priceLine");

    act(() => result.current.setPage(3));
    act(() => result.current.setPriceLineFilter("2"));

    expect(lastQueryParams()).toMatchObject({ priceLine: 2, page: 1 });

    act(() => result.current.setPriceLineFilter("all"));
    expect(lastQueryParams()).not.toHaveProperty("priceLine");
  });
});

describe("usePurchases — recebimento que reativa o produto", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
    dismissReactivatedProducts();
  });

  it("anuncia quem voltou a Ativo e leva à tela do produto", async () => {
    const reativados = [{ productId: 963, productName: "SACOLA [CACHORRO]", previousStatus: "Inactive" }];
    mocks.receivePurchase.mockResolvedValue(
      compra({ productId: 963, productGroupId: 805, status: "Received", reactivatedProducts: reativados }),
    );
    const ouvinte = vi.fn();
    const cancelar = subscribeToReactivations(ouvinte);
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(compra({ productId: 963, productGroupId: 805 })));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(productStockTabPathname(805, 963)));
    cancelar();
    expect(ouvinte).toHaveBeenCalledWith(reativados);
  });
});

describe("usePurchases — recebimento que tira o produto do controle (14/10/2026)", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.toast.mockClear();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  it("esquece os catálogos do produto antes de abrir a tela dele", async () => {
    // O recebimento pode transformar o produto simples em produto com variações.
    // Com o grupo velho no cache, o cadastro abria como simples e o Salvar era
    // recusado: "Não é possível desabilitar variações" (05/11 e 09/12/2026).
    const catalogos = [
      CATALOG_KEYS.productGroups,
      CATALOG_KEYS.productTags,
      CATALOG_KEYS.productGroupImages,
      CATALOG_KEYS.images,
      ["product-for-entry", 963],
    ];
    const queryClient = createQueryClient();
    for (const chave of catalogos) queryClient.setQueryData(chave, [{ id: 805, hasVariations: false }]);
    queryClient.setQueryData(CATALOG_KEYS.departments, [{ id: 1, name: "Casa" }]);
    let noCacheAoAbrir: unknown[] = [];
    mocks.navigate.mockImplementation(() => {
      noCacheAoAbrir = catalogos.map((chave) => queryClient.getQueryData(chave));
    });
    mocks.receivePurchase.mockResolvedValue(
      compra({ productId: 963, productGroupId: 805, status: "Received" }),
    );
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper(queryClient) });

    act(() => result.current.startReceive(compra({ productId: 963, productGroupId: 805 })));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    expect(noCacheAoAbrir).toEqual(catalogos.map(() => undefined));
    // O que o recebimento não muda fica: relê-lo seria peso à toa.
    expect(queryClient.getQueryData(CATALOG_KEYS.departments)).toBeDefined();
    mocks.navigate.mockReset();
  });

  it("avisa quem ficou fora do controle de estoque com Planejar viagem", async () => {
    // Compra de 3 unidades no atacado: o backend desliga o controle do produto e
    // diz quem. Sem o aviso, quem lançou só descobriria procurando no relatório.
    mocks.receivePurchase.mockResolvedValue(
      compra({
        productId: 963,
        productGroupId: 805,
        status: "Received",
        planTripProducts: [{ productId: 963, productName: "SACOLA [CACHORRO]" }],
      }),
    );
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(compra({ productId: 963, productGroupId: 805 })));
    act(() => result.current.confirmReceive());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "1 produto ficou fora do controle de estoque",
          description: expect.stringContaining("SACOLA [CACHORRO]"),
          variant: "warning",
        }),
      ),
    );
  });

  it("sem a lista — a API omite quando ninguém saiu —, só o aviso de sempre", async () => {
    mocks.receivePurchase.mockResolvedValue(
      compra({ productId: 963, productGroupId: 805, status: "Received" }),
    );
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(compra({ productId: 963, productGroupId: 805 })));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Compra lançada no estoque" }));
  });
});

describe("purchasesStatusParams", () => {
  it("traduz os dois valores especiais e o código de situação", () => {
    expect(purchasesStatusParams(STATUS_FILTER_OPEN)).toEqual({ onlyOpen: true });
    expect(purchasesStatusParams(STATUS_FILTER_ALL)).toEqual({});
    expect(purchasesStatusParams("3")).toEqual({ status: 3 });
  });
});

describe("usePurchases — filtro de situação", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetPurchases.mockReturnValue({ data: undefined, isLoading: false, isError: false, error: null });
  });

  it("abre em Não lançadas: pede só as compras em aberto, sem código de situação", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    expect(result.current.statusFilter).toBe(STATUS_FILTER_OPEN);
    expect(lastQueryParams()).toMatchObject({ onlyOpen: true, page: 1 });
    expect(lastQueryParams()).not.toHaveProperty("status");
  });

  it("trocar para uma situação ou para todas tira o onlyOpen e volta à página 1", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.setPage(3));
    act(() => result.current.setStatusFilter("3")); // Lançado

    expect(result.current.page).toBe(1);
    expect(lastQueryParams()).toMatchObject({ status: 3, page: 1 });
    expect(lastQueryParams().onlyOpen).toBeUndefined();

    act(() => result.current.setStatusFilter(STATUS_FILTER_ALL));
    expect(lastQueryParams()).not.toHaveProperty("status");
    expect(lastQueryParams().onlyOpen).toBeUndefined();
  });
});

describe("usePurchases — recebimento com marca nova (fase 4)", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.receivePurchase.mockReset();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  it("manda a linha da marca nova com o id do item, o código e a marca do cadastro atual", async () => {
    mocks.receivePurchase.mockResolvedValue(compra({ productGroupId: 805, status: "Received" }));
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() =>
      result.current.startReceive(
        compra({
          productId: null,
          productGroupId: 805,
          groupHasVariations: false,
          items: [
            {
              id: 80,
              productId: 963,
              productName: "SACOLA",
              quantity: 10,
              grossTotal: 45,
              finalTotal: 45,
              stock: 1,
              unitFinal: 4.5,
            },
            {
              id: 81,
              productName: "",
              quantity: 10,
              grossTotal: 45,
              finalTotal: 45,
              stock: 0,
              unitFinal: 4.5,
              newBrand: "VI",
            },
          ],
        }),
      ),
    );
    act(() => result.current.updateReceiveBrand(-81, "newBarcode", " 55 "));
    act(() => result.current.updateReceiveForm("currentBrand", "ORIGINAL"));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.receivePurchase).toHaveBeenCalled());
    const [, corpo] = mocks.receivePurchase.mock.calls[0];
    expect(corpo.currentBrand).toBe("ORIGINAL");
    expect(corpo.items).toEqual([
      { productId: 963, quantity: 10, finalTotal: 45 },
      {
        productId: null,
        purchaseItemId: 81,
        quantity: 10,
        finalTotal: 45,
        barcode: "55",
        generateBarcode: false,
      },
    ]);
  });
});

describe("usePurchases — produto novo com variações (fase 5)", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.receivePurchase.mockReset();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  /** A compra de "CUECA BOXER" em P e M, ainda sem cadastro. */
  const novaComTamanhos = () =>
    compra({
      productId: null,
      productGroupId: null,
      newVariationGradeType: "Size",
      items: [
        {
          id: 90,
          productName: "",
          quantity: 2,
          grossTotal: 20,
          finalTotal: 20,
          stock: 0,
          unitFinal: 10,
          newValue: "P",
        },
        {
          id: 91,
          productName: "",
          quantity: 3,
          grossTotal: 30,
          finalTotal: 30,
          stock: 0,
          unitFinal: 10,
          newValue: "M",
          newBarcode: "7891234567895",
        },
      ],
    });

  it("o recebimento é a conferência, e não o cadastro preenchido", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(novaComTamanhos()));

    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(
      result.current.receiveForm.items.map((item) => [item.productId, item.newBrand, item.newBarcode]),
    ).toEqual([
      [-90, "P", ""],
      [-91, "M", "7891234567895"],
    ]);
  });

  it("manda cada variação com o id do item e o código, e vai ao produto criado", async () => {
    mocks.receivePurchase.mockResolvedValue(compra({ productGroupId: 900, status: "Received" }));
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(novaComTamanhos()));
    act(() => result.current.updateReceiveBrand(-90, "generateBarcode", true));
    act(() => result.current.updateReceiveForm("price", 25));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.receivePurchase).toHaveBeenCalled());
    const [, corpo] = mocks.receivePurchase.mock.calls[0];
    expect(corpo.price).toBe(25);
    expect(corpo.items).toEqual([
      {
        productId: null,
        purchaseItemId: 90,
        quantity: 2,
        finalTotal: 20,
        barcode: null,
        generateBarcode: true,
      },
      {
        productId: null,
        purchaseItemId: 91,
        quantity: 3,
        finalTotal: 30,
        barcode: "7891234567895",
        generateBarcode: false,
      },
    ]);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
  });
});

describe("usePurchases — filtro de fornecedor lembrado (22/10/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.useGetPurchases.mockReturnValue({ data: undefined, isLoading: false, isError: false, error: null });
  });

  it("sem memória, pede todos os fornecedores", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    expect(result.current.supplierFilter).toBe("all");
    expect(lastQueryParams()).not.toHaveProperty("supplierId");
  });

  it("o filtro escolhido vai na consulta, volta à página 1 e sobrevive à tela ser desmontada", () => {
    const primeira = renderHook(() => usePurchases(), { wrapper: createWrapper() });
    act(() => primeira.result.current.setPage(2));
    act(() => primeira.result.current.setSupplierFilter("13"));

    expect(primeira.result.current.page).toBe(1);
    expect(lastQueryParams()).toMatchObject({ supplierId: 13, page: 1 });

    // Registrar a compra ou lançar o recebimento leva para fora e volta: a tela
    // nasce de novo, com o filtro de antes.
    primeira.unmount();
    const segunda = renderHook(() => usePurchases(), { wrapper: createWrapper() });
    expect(segunda.result.current.supplierFilter).toBe("13");
    expect(lastQueryParams()).toMatchObject({ supplierId: 13 });
  });
});

describe("usePurchases — código de barras mudou e margem negativa no recebimento (22/10/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
    mocks.receivePurchase.mockResolvedValue(
      compra({ productId: 963, productGroupId: 805, status: "Received" }),
    );
  });

  const comItem = () =>
    compra({
      productId: 963,
      productGroupId: 805,
      productPrice: 9.9,
      items: [
        {
          id: 6,
          productId: 963,
          productName: "SACOLA KRAFT",
          barcode: "7891234567895",
          quantity: 20,
          grossTotal: 90,
          finalTotal: 90,
          stock: 3,
          unitFinal: 4.5,
        },
      ],
    });

  it("o código novo bipado vai no corpo do recebimento", async () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.updateReceiveBarcode(963, " 77 "));
    act(() => result.current.confirmReceive());

    await waitFor(() =>
      expect(mocks.receivePurchase).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ barcodeChanges: [{ productId: 963, barcode: "77" }] }),
      ),
    );
  });

  it("sem código novo, o corpo não leva a lista", async () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.confirmReceive());

    await waitFor(() => expect(mocks.receivePurchase).toHaveBeenCalled());
    expect(mocks.receivePurchase.mock.calls[0][1].barcodeChanges).toBeUndefined();
  });

  it("preço abaixo do custo pergunta antes, e só confirmando lança", async () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.updateReceiveForm("price", 3.9));
    act(() => result.current.confirmReceive());

    expect(result.current.belowCostOpen).toBe(true);
    expect(mocks.receivePurchase).not.toHaveBeenCalled();

    act(() => result.current.confirmReceiveBelowCost());
    await waitFor(() =>
      expect(mocks.receivePurchase).toHaveBeenCalledWith(7, expect.objectContaining({ price: 3.9 })),
    );
  });

  it("confirmar depois de revisar não lança — o diálogo ainda está saindo da tela", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.updateReceiveForm("price", 3.9));
    act(() => result.current.confirmReceive());
    act(() => result.current.cancelReceiveBelowCost());
    act(() => result.current.confirmReceiveBelowCost());

    expect(mocks.receivePurchase).not.toHaveBeenCalled();
  });

  it("preço em branco confere o preço ATUAL do produto contra o custo", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive({ ...(comItem() as object), productPrice: 4 } as never));
    act(() => result.current.updateReceiveForm("price", 0));
    act(() => result.current.confirmReceive());

    expect(result.current.belowCostOpen).toBe(true);
  });

  it("preço acima de R$ 30 pergunta se é Uaus+ e só lança com o sim (sem teto desde 29/11/2026)", async () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.updateReceiveForm("price", 189.9));
    act(() => result.current.confirmReceive());

    expect(result.current.aboveCoreLineOpen).toBe(true);
    expect(mocks.receivePurchase).not.toHaveBeenCalled();

    act(() => result.current.confirmReceiveAboveCoreLine());
    await waitFor(() =>
      expect(mocks.receivePurchase).toHaveBeenCalledWith(7, expect.objectContaining({ price: 189.9 })),
    );
    expect(result.current.aboveCoreLineOpen).toBe(false);
  });

  it("repor um produto da Uaus+ pelo preço que ele já tem não pergunta de novo", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive({ ...(comItem() as object), productPrice: 189.9 } as never));
    act(() => result.current.updateReceiveForm("price", 189.9));
    act(() => result.current.confirmReceive());

    expect(result.current.aboveCoreLineOpen).toBe(false);
  });

  it("acima de R$ 30, a pergunta fechada não lança no clique atrasado", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() => result.current.startReceive(comItem()));
    act(() => result.current.updateReceiveForm("price", 189.9));
    act(() => result.current.confirmReceive());
    act(() => result.current.cancelReceiveAboveCoreLine());
    act(() => result.current.confirmReceiveAboveCoreLine());

    expect(mocks.receivePurchase).not.toHaveBeenCalled();
  });
});

describe("usePurchases — preço do recebimento sem preço na compra (22/10/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
  });

  it("vem com o preço ATUAL do produto quando a compra não decidiu um", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() =>
      result.current.startReceive(compra({ productId: 963, productGroupId: 805, productPrice: 9.9 })),
    );

    expect(result.current.receiveForm.price).toBe(9.9);
  });

  it("o preço decidido na compra continua mandando", () => {
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });

    act(() =>
      result.current.startReceive(
        compra({ productId: 963, productGroupId: 805, productPrice: 9.9, suggestedPrice: 12.9 }),
      ),
    );

    expect(result.current.receiveForm.price).toBe(12.9);
  });
});

describe("usePurchases — Cancelar recebimento pelo rodapé (23/10/2026)", () => {
  beforeEach(() => {
    mocks.useGetPurchases.mockReturnValue({ data: { data: [], total: 0 }, isLoading: false });
    mocks.getPurchase.mockReset();
  });

  it("a modal da compra fecha para a confirmação abrir, e desistir a reabre", async () => {
    const lancada = compra({ id: 251, status: "Received", productName: "CAMISETA TESTE" });
    mocks.getPurchase.mockResolvedValue(lancada);
    const { result } = renderHook(() => usePurchases(), { wrapper: createWrapper() });
    act(() => result.current.form.openEdit(lancada));

    act(() => result.current.cancelReceiptOfOpenPurchase());

    expect(result.current.form.open).toBe(false);
    expect(result.current.cancelReceipt.target).toEqual({ id: 251, productName: "CAMISETA TESTE" });

    // "Voltar": a lista abre em "Não lançadas", sem esta compra — sem reabrir, o
    // operador perdia de vista o que estava olhando.
    act(() => result.current.cancelReceipt.close());

    await waitFor(() => expect(result.current.form.open).toBe(true));
    expect(mocks.getPurchase).toHaveBeenCalledWith(251);
    expect(result.current.form.editingId).toBe(251);
  });
});
