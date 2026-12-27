import { renderHook, act, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getGetPurchaseEntriesQueryKey } from "@workspace/api-client-react";
import { RESOURCE_KEYS } from "@/hooks/use-catalog";
import { dismissReactivatedProducts, subscribeToReactivations } from "@/lib/product-reactivation";

const mocks = vi.hoisted(() => ({
  receiveEntry: vi.fn(),
  useReceivePurchaseEntry: vi.fn(),
  deleteEntry: vi.fn(),
  useDeletePurchaseEntry: vi.fn(),
  useGetPurchaseEntries: vi.fn(),
  getProductById: vi.fn(),
}));

vi.mock("@/services/suppliers.service", () => ({
  getAllSuppliers: vi.fn(() => Promise.resolve([{ id: 10, name: "Supp 10" }])),
}));

vi.mock("@/services/products.service", () => ({
  getProductById: mocks.getProductById,
}));

// Dubla só o que fala com a rede; o resto do api-client — as chaves de cache
// inclusive — continua sendo o de verdade, senão o teste de invalidação
// validaria a chave inventada no mock em vez da que a tela usa.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetPurchaseEntries: mocks.useGetPurchaseEntries,
  useGetPurchaseEntryDetails: vi.fn(() => ({ data: undefined, isLoading: false })),
  useReceivePurchaseEntry: mocks.useReceivePurchaseEntry,
  useDeletePurchaseEntry: mocks.useDeletePurchaseEntry,
}));

const mockToast = vi.fn();
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mockToast }),
}));

const { useProductStockEntries } = await import("../useProductStockEntries");

const createWrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return Object.assign(wrapper, { queryClient });
};

/** Parâmetros com que o hook consultou a listagem na última renderização. */
function lastListParams() {
  return mocks.useGetPurchaseEntries.mock.calls.at(-1)?.[0];
}

/** Opções da última chamada da listagem — é aí que mora o `enabled`. */
function lastListOptions() {
  return mocks.useGetPurchaseEntries.mock.calls.at(-1)?.[1];
}

function receiveOptions() {
  return mocks.useReceivePurchaseEntry.mock.calls.at(-1)?.[0];
}

function deleteOptions() {
  return mocks.useDeletePurchaseEntry.mock.calls.at(-1)?.[0];
}

function lastPayload() {
  return mocks.receiveEntry.mock.calls.at(-1)?.[0]?.data;
}

const submit = (result: { current: ReturnType<typeof useProductStockEntries> }) =>
  act(() => result.current.handleSaveEntry({ preventDefault: vi.fn() } as unknown as React.FormEvent));

describe("useProductStockEntries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useReceivePurchaseEntry.mockReturnValue({ mutate: mocks.receiveEntry, isPending: false });
    mocks.useDeletePurchaseEntry.mockReturnValue({ mutate: mocks.deleteEntry });
    mocks.useGetPurchaseEntries.mockReturnValue({
      data: { data: [], total: 0, totalPages: 1 },
      isLoading: false,
      isError: false,
      error: null,
    });
    mocks.getProductById.mockResolvedValue({
      id: 201,
      name: "COPO TÉRMICO",
      barcode: "7891",
      price: 39.9,
      costPrice: 18.4,
      stock: 7,
    });
  });

  it("consulta a listagem filtrada pelo produto", () => {
    renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    expect(lastListParams()).toMatchObject({ productId: 201, page: 1 });
    expect(lastListOptions().query.enabled).toBe(true);
  });

  it("não consulta nada enquanto o produto não foi salvo", () => {
    // Produto novo ainda não tem id. Consultar com `undefined` traria as
    // entradas de TODOS os produtos como se fossem deste.
    renderHook(() => useProductStockEntries(null), { wrapper: createWrapper() });

    expect(lastListParams().productId).toBeUndefined();
    expect(lastListOptions().query.enabled).toBe(false);
  });

  it("volta para a primeira página ao trocar de produto", async () => {
    // Trocar de variação mantendo a página 3 mostraria "nenhuma entrada" para
    // um produto que tem entradas.
    const { result, rerender } = renderHook(({ id }: { id: number }) => useProductStockEntries(id), {
      wrapper: createWrapper(),
      initialProps: { id: 201 },
    });

    act(() => result.current.setPage(3));
    expect(result.current.page).toBe(3);

    rerender({ id: 202 });

    await waitFor(() => expect(result.current.page).toBe(1));
  });

  it("abre o lançamento já com o custo e o preço vigentes sugeridos", async () => {
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.product?.costPrice).toBe(18.4));
    act(() => result.current.openNewEntry());

    expect(result.current.newEntryModalOpen).toBe(true);
    expect(result.current.form).toMatchObject({ quantity: 1, unitCost: 18.4, price: 39.9 });
  });

  it("pré-seleciona o fornecedor da entrada mais recente ao abrir o lançamento", async () => {
    // O caso comum é repor com quem já vendeu — a listagem vem ordenada da mais
    // nova para a mais velha, então o primeiro item é o último fornecedor.
    mocks.useGetPurchaseEntries.mockReturnValue({
      data: {
        data: [
          { id: 9, entryDate: "2026-08-20T00:00:00", supplierId: 44, invoiceNumber: null, total: 10 },
          { id: 8, entryDate: "2026-08-01T00:00:00", supplierId: 10, invoiceNumber: null, total: 20 },
        ],
        total: 2,
        totalPages: 1,
      },
      isLoading: false,
      isError: false,
      error: null,
    });
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.product?.costPrice).toBe(18.4));
    act(() => result.current.openNewEntry());

    expect(result.current.form.supplierId).toBe("44");
  });

  it("recusa preço de venda zero — ele passa a valer no cadastro do produto", () => {
    // Regressão: o backend grava o `price` do item como preço de venda do
    // produto; zero aqui zerava o preço da loja em silêncio.
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("quantity", 2);
      result.current.updateForm("unitCost", 18.4);
      result.current.updateForm("price", 0);
    });
    submit(result);

    expect(mocks.receiveEntry).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ variant: "warning" }));
  });

  it("envia a data como instante LOCAL, com o produto da aba como único item", () => {
    // Regressão do 500 ao salvar: `entry_date` é `timestamp without time zone` e
    // o Npgsql recusa um DateTime com Kind=Utc, que é o que o toISOString gera.
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("entryDate", "2026-08-16");
      result.current.updateForm("quantity", 12);
      result.current.updateForm("unitCost", 18.4);
      result.current.updateForm("price", 29.9);
    });
    submit(result);

    expect(lastPayload()).toMatchObject({
      supplierId: 10,
      entryDate: "2026-08-16T00:00:00",
      items: [{ productId: 201, quantity: 12, unitCost: 18.4, price: 29.9 }],
    });
    expect(lastPayload().entryDate).not.toContain("Z");
  });

  it("reenvia a MESMA chave de idempotência num retry, e troca a cada abertura", async () => {
    // A chave é o que faz o retry pós-timeout devolver a nota já gravada em vez
    // de duplicar lote e estoque; renovar por tentativa quebraria a proteção.
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("quantity", 2);
      result.current.updateForm("price", 29.9);
    });
    submit(result);
    const primeira = lastPayload().clientReference;
    submit(result);

    expect(primeira).toEqual(expect.any(String));
    expect(lastPayload().clientReference).toBe(primeira);

    await waitFor(() => expect(result.current.product?.costPrice).toBe(18.4));
    act(() => result.current.openNewEntry());
    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("price", 29.9);
    });
    submit(result);

    expect(lastPayload().clientReference).not.toBe(primeira);
  });

  it("preço acima de R$ 30, diferente do atual, pergunta se é Uaus+ antes de gravar (29/11/2026)", async () => {
    // O preço da entrada passa a valer no cadastro: 29,90 digitado como 299,00 ia
    // direto para o PDV e o site depois que o teto saiu da API.
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.product?.price).toBe(39.9));

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("quantity", 2);
      result.current.updateForm("price", 299);
    });
    submit(result);

    expect(result.current.aboveCoreLineOpen).toBe(true);
    expect(mocks.receiveEntry).not.toHaveBeenCalled();

    act(() => result.current.confirmAboveCoreLine());
    expect(lastPayload().items[0].price).toBe(299);
    expect(result.current.aboveCoreLineOpen).toBe(false);
  });

  it("repor pelo preço que o produto já tem não pergunta, mesmo acima de R$ 30", async () => {
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.product?.price).toBe(39.9));

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("quantity", 2);
      result.current.updateForm("price", 39.9);
    });
    submit(result);

    expect(result.current.aboveCoreLineOpen).toBe(false);
    expect(lastPayload().items[0].price).toBe(39.9);
  });

  it("recusa o envio sem fornecedor e com quantidade zerada", () => {
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    submit(result);
    expect(mocks.receiveEntry).not.toHaveBeenCalled();

    act(() => {
      result.current.updateForm("supplierId", "10");
      result.current.updateForm("quantity", 0);
    });
    submit(result);

    expect(mocks.receiveEntry).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ variant: "warning" }));
  });

  it("recarrega entradas e produtos depois de gravar", async () => {
    const wrapper = createWrapper();
    const invalidateSpy = vi.spyOn(wrapper.queryClient, "invalidateQueries");
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper });

    act(() => result.current.setPage(2));
    await act(async () => receiveOptions().mutation.onSuccess({ id: 77 }));

    expect(result.current.page).toBe(1);
    expect(result.current.newEntryModalOpen).toBe(false);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: getGetPurchaseEntriesQueryKey() });
    // Receber mercadoria grava custo, preço e saldo no PRODUTO: sem esta, a
    // listagem atrás da tela continuaria com o estoque de antes.
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RESOURCE_KEYS.products });
  });

  it("avisa quem a entrada tirou do controle de estoque com Planejar viagem (14/10/2026)", async () => {
    renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    await act(async () =>
      receiveOptions().mutation.onSuccess({
        id: 77,
        planTripProducts: [
          { productId: 201, productName: "COPO [AZUL]" },
          { productId: 202, productName: "COPO [VERDE]" },
        ],
      }),
    );

    expect(mockToast).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: "2 produtos ficaram fora do controle de estoque",
        description: expect.stringContaining("COPO [AZUL], COPO [VERDE]"),
        variant: "warning",
      }),
    );

    // Entrada comum: a API omite o campo, e o único aviso é o de sucesso.
    mockToast.mockClear();
    await act(async () => receiveOptions().mutation.onSuccess({ id: 78 }));
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: "warning" }));
  });

  it("anuncia quem a entrada reativou — o aviso e o formulário do produto escutam", async () => {
    dismissReactivatedProducts();
    const reativados = [{ productId: 201, productName: "BALDE [PRETO]", previousStatus: "OutOfStock" }];
    const ouvinte = vi.fn();
    const cancelar = subscribeToReactivations(ouvinte);
    renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });

    await act(async () => receiveOptions().mutation.onSuccess({ id: 77, reactivatedProducts: reativados }));
    // Entrada sem reativação: a API omite o campo, e nada é anunciado.
    await act(async () => receiveOptions().mutation.onSuccess({ id: 78 }));
    cancelar();

    expect(ouvinte.mock.calls).toEqual([[reativados]]);
  });

  it("o retry que volta sem a lista ainda avisa — pela diferença antes e depois", async () => {
    // A resposta se perdeu depois de o servidor gravar e reativar; o reenvio com a
    // mesma chave devolve a nota já gravada, SEM a lista. Sem o aviso, o editor
    // aberto ficaria com "Sem estoque" e o Salvar seguinte desfaria a reativação.
    dismissReactivatedProducts();
    mocks.getProductById
      .mockResolvedValueOnce({
        id: 201,
        name: "COPO",
        displayName: "COPO [AZUL]",
        status: "OutOfStock",
        stock: 0,
      })
      .mockResolvedValue({ id: 201, name: "COPO", displayName: "COPO [AZUL]", status: "Active", stock: 4 });
    const ouvinte = vi.fn();
    const cancelar = subscribeToReactivations(ouvinte);
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.product).toBeTruthy());

    await act(async () => receiveOptions().mutation.onSuccess({ id: 77 }));
    cancelar();

    expect(ouvinte).toHaveBeenCalledWith([
      { productId: 201, productName: "COPO [AZUL]", previousStatus: "OutOfStock" },
    ]);
  });

  it("recarrega entradas e produtos depois de cancelar uma entrada", async () => {
    const wrapper = createWrapper();
    const invalidateSpy = vi.spyOn(wrapper.queryClient, "invalidateQueries");
    const { result } = renderHook(() => useProductStockEntries(201), { wrapper });

    act(() => result.current.openDetails(77));
    expect(result.current.selectedEntryId).toBe(77);

    await act(async () => deleteOptions().mutation.onSuccess());

    expect(result.current.detailsModalOpen).toBe(false);
    expect(result.current.selectedEntryId).toBeNull();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: getGetPurchaseEntriesQueryKey() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RESOURCE_KEYS.products });
  });
});

describe("entrada pré-preenchida por uma compra", () => {
  const prefill = {
    reference: "compra-5",
    supplierId: 10,
    quantity: 3,
    unitCost: 33.33,
    // O nº da nota digitado na compra (24/09/2026).
    invoiceNumber: "NF 4521",
    notes: "Recebimento da compra #5",
  };

  it("abre a modal sozinha com fornecedor, quantidade, custo e nota da compra — uma vez só", async () => {
    // É o "avançar para a entrada" do recebimento de produto novo: o operador
    // acabou de salvar o cadastro e a modal já vem com o que a compra sabe. O
    // preço de venda NÃO vem da compra — é o do cadastro recém-salvo.
    const { result } = renderHook(() => useProductStockEntries(201, { prefill }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.newEntryModalOpen).toBe(true));
    expect(result.current.form).toMatchObject({
      supplierId: "10",
      quantity: 3,
      unitCost: 33.33,
      invoiceNumber: "NF 4521",
      notes: "Recebimento da compra #5",
    });
    expect(result.current.form.price).toBe(result.current.product?.price);

    // Fechar não reabre: a abertura automática é por compra, não por render.
    act(() => result.current.setNewEntryModalOpen(false));
    expect(result.current.newEntryModalOpen).toBe(false);
  });

  describe("conferência com o total pago na compra (26/12/2026)", () => {
    // A compra 382: 10 un. por R$ 31,99, e chegaram 20.
    const comTotal = { ...prefill, quantity: 10, unitCost: 3.2, paidTotal: 31.99 };

    beforeEach(() => {
      mocks.receiveEntry.mockClear();
    });

    async function abrir() {
      const tela = renderHook(() => useProductStockEntries(201, { prefill: comTotal }), {
        wrapper: createWrapper(),
      });
      await waitFor(() => expect(tela.result.current.newEntryModalOpen).toBe(true));
      return tela.result;
    }

    it("sem mexer em nada, grava direto", async () => {
      const result = await abrir();

      submit(result);

      expect(result.current.paidMismatchOpen).toBe(false);
      expect(lastPayload().items[0]).toMatchObject({ quantity: 10, unitCost: 3.2 });
    });

    it("quantidade trocada sem refazer o custo pergunta antes; revisar não grava", async () => {
      const result = await abrir();
      act(() => result.current.updateForm("quantity", 20));

      submit(result);

      expect(result.current.paidMismatchOpen).toBe(true);
      expect(mocks.receiveEntry).not.toHaveBeenCalled();

      act(() => result.current.cancelPaidMismatch());
      // O diálogo que fecha ainda aceita clique na saída.
      act(() => result.current.confirmPaidMismatch());
      expect(mocks.receiveEntry).not.toHaveBeenCalled();
    });

    it("dividir o valor pago refaz o custo, e aí grava direto", async () => {
      const result = await abrir();
      act(() => result.current.updateForm("quantity", 20));
      act(() => result.current.splitPaidTotal());
      expect(result.current.form.unitCost).toBe(1.6);

      submit(result);

      expect(lastPayload().items[0]).toMatchObject({ quantity: 20, unitCost: 1.6 });
    });

    it("veio só uma parte: confirmar grava como está digitado", async () => {
      const result = await abrir();
      act(() => result.current.updateForm("quantity", 4));
      submit(result);

      act(() => result.current.confirmPaidMismatch());

      expect(lastPayload().items[0]).toMatchObject({ quantity: 4, unitCost: 3.2 });
      expect(result.current.paidMismatchOpen).toBe(false);
    });

    it("com preço acima de R$ 30, as duas perguntas vêm uma depois da outra", async () => {
      const result = await abrir();
      act(() => {
        result.current.updateForm("quantity", 4);
        result.current.updateForm("price", 299);
      });
      submit(result);
      expect(result.current.aboveCoreLineOpen).toBe(false);

      act(() => result.current.confirmPaidMismatch());
      expect(result.current.paidMismatchOpen).toBe(false);
      expect(result.current.aboveCoreLineOpen).toBe(true);
      expect(mocks.receiveEntry).not.toHaveBeenCalled();

      act(() => result.current.confirmAboveCoreLine());
      expect(lastPayload().items[0]).toMatchObject({ quantity: 4, price: 299 });
    });
  });

  it("avisa quem chamou com o id da entrada gravada, para a compra ser fechada", async () => {
    const onEntrySaved = vi.fn();
    renderHook(() => useProductStockEntries(201, { onEntrySaved }), { wrapper: createWrapper() });

    await act(async () => {
      await receiveOptions().mutation.onSuccess({ id: 77 });
    });

    expect(onEntrySaved).toHaveBeenCalledWith(77);
  });
});
