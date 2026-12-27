import { renderHook, act, waitFor } from "@testing-library/react";
import { useProductEditor } from "../useProductEditor";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GRADE_TYPE } from "@workspace/api-client-react";
import { syncProductGroupImages } from "@/services/products.service";
import { createImageFromFile } from "@/services/images.service";

const mocks = vi.hoisted(() => ({
  saveProductGroupWithProducts: vi.fn(() =>
    Promise.resolve({
      group: { id: 1 } as { id: number; stockPerVariation?: boolean },
      products: [{ id: 10, canDelete: true }],
    }),
  ),
  markPurchaseReceived: vi.fn(() => Promise.resolve({})),
  /** A página de produtos do grupo aberto — a que hidrata a tabela de variações. */
  getProductsPage: vi.fn((): Promise<{ data: unknown[]; total: number }> =>
    Promise.resolve({ data: [], total: 0 }),
  ),
  getProductById: vi.fn((): Promise<unknown> => Promise.resolve(null)),
}));

/** O corpo do último salvamento, como o hook o montou. */
function ultimoPayload() {
  return (mocks.saveProductGroupWithProducts.mock.lastCall as unknown as [{ showOnSite?: boolean }])[0];
}

// Dubla só o que fala com a rede; o resto do api-client continua o de verdade.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  saveProductGroupWithProducts: mocks.saveProductGroupWithProducts,
  // O mínimo padrão da loja (controle de estoque) — sem rede no teste.
  useGetCompanySettings: () => ({ data: { defaultMinStock: 2 } }),
  markPurchaseReceived: mocks.markPurchaseReceived,
}));

// Mock services and utilities
vi.mock("@/services/products.service", () => ({
  getAllProducts: vi.fn(() => Promise.resolve([])),
  getAllProductGroupImages: vi.fn(() => Promise.resolve([])),
  getAllProductTags: vi.fn(() => Promise.resolve([])),
  getProductsPage: mocks.getProductsPage,
  getProductById: mocks.getProductById,
  syncProductTags: vi.fn(() => Promise.resolve()),
  syncProductGroupImages: vi.fn(() => Promise.resolve([])),
  deleteProduct: vi.fn(() => Promise.resolve()),
  deleteProductGroup: vi.fn(() => Promise.resolve()),
}));

// A categoria 7 existe para o cadastro vindo de uma COMPRA achar o departamento
// dela: o departamento não é gravado em lugar nenhum, sai da categoria.
vi.mock("@/services/categories.service", () => ({
  getAllCategories: vi.fn(() =>
    Promise.resolve([{ id: 7, departmentId: 4, name: "Canecas", description: null, productCount: 0 }]),
  ),
  getGradesByCategoryId: vi.fn(() => Promise.resolve([])),
  getAllDepartments: vi.fn(() => Promise.resolve([{ id: 4, name: "Utilidades", description: null }])),
}));

vi.mock("@/services/tags.service", () => ({
  getAllTags: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/services/images.service", () => ({
  getAllImages: vi.fn(() => Promise.resolve([])),
  createImageFromFile: vi.fn(() => Promise.resolve({ id: 99, url: "img.png" })),
}));

vi.mock("@/services/core", () => ({
  getEnumOptions: vi.fn(() => Promise.resolve([])),
  buildPublicImageUrl: vi.fn((url) => url),
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useProductEditor Hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should initialize default form values and detail status", () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    expect(result.current.detailOpen).toBe(false);
    expect(result.current.saving).toBe(false);
    expect(result.current.form.productGroupName).toBe("");
    expect(result.current.form.hasVariations).toBe(false);
  });

  it("should handle openDetail in create mode", () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail();
    });

    expect(result.current.detailOpen).toBe(true);
    expect(result.current.editingGroupId).toBeNull();
  });

  it("should handle openDetail in edit mode", () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    const mockProduct = {
      id: 10,
      name: "COPO VERDE",
      price: 15.5,
      barcode: "123456",
      productGroup: {
        id: 1,
        name: "COPO",
        description: "Desc",
        hasVariations: false,
        showOnSite: true,
      },
      tags: [],
      images: [],
    };

    act(() => {
      result.current.openDetail(mockProduct);
    });

    expect(result.current.detailOpen).toBe(true);
    expect(result.current.editingGroupId).toBe(1);
    expect(result.current.productEditor.name).toBe("COPO VERDE");
    expect(result.current.productEditor.price).toBe(15.5);
  });

  it("produto simples aberto pela LISTAGEM completa o controle de estoque pelo servidor", async () => {
    // REGRESSÃO (revisão de 29/09/2026): a linha da tabela não traz o controle,
    // e a aba Opcionais mostrava "ligado" num produto desligado pelo relatório.
    mocks.getProductById.mockResolvedValueOnce({
      id: 10,
      stockControlEnabled: false,
      stockControlDisabledReason: "EndOfLine",
      forecastStatus: "Controlled",
      monthlySalesMedian: 4,
    });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 10,
        name: "COPO VERDE",
        price: 15.5,
        barcode: "123456",
        productGroup: { id: 1, name: "COPO", hasVariations: false, showOnSite: true },
        tags: [],
        images: [],
      });
    });

    await waitFor(() => expect(result.current.stockControl.view.state).toBe("off"));
    expect(mocks.getProductById).toHaveBeenCalledWith(10);
    expect(result.current.stockControl.view.reason).toBe("EndOfLine");
    expect(result.current.isDirty).toBe(false);
  });

  it("produto simples aberto pela LISTAGEM trava o código quando ele já vendeu", async () => {
    // REGRESSÃO (revisão da fase 4, 21/10/2026): a linha da tabela não traz se o
    // código vendeu, e o campo ficava editável — o salvar inteiro era recusado.
    mocks.getProductById.mockResolvedValueOnce({ id: 10, stockControlEnabled: true, hasSales: true });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 10,
        name: "COPO VERDE",
        price: 15.5,
        barcode: "123456",
        stockControlEnabled: true,
        productGroup: { id: 1, name: "COPO", hasVariations: false, showOnSite: true },
        tags: [],
        images: [],
      });
    });

    await waitFor(() => expect(result.current.productEditor.hasSales).toBe(true));
    expect(mocks.getProductById).toHaveBeenCalledWith(10);
  });

  it("trocar o código de um cadastro com venda recarrega a tela com as duas variações (22/10/2026)", async () => {
    // O servidor manteve o código antigo neste cadastro (marca M1) e criou
    // a variação 11 com o código novo: o produto simples passou a ter variações, e
    // a tabela tem que trazer as duas — com a nova selecionada.
    mocks.saveProductGroupWithProducts.mockResolvedValueOnce({
      group: { id: 1 },
      products: [
        {
          id: 10,
          canDelete: false,
          barcodeSplit: {
            newProductId: 11,
            newBarcode: "2000000000770",
            previousBarcode: "123456",
            previousBrand: "M1",
          },
        } as never,
      ],
    });
    const linha = (id: number, barcode: string, valores: { gradeType: number; value: string }[]) => ({
      id,
      name: "COPO",
      description: "",
      price: 15.5,
      stock: id === 10 ? 2 : 0,
      minStock: 0,
      status: 2,
      barcode,
      productGroupId: 1,
      variationValues: valores,
      canDelete: false,
    });
    mocks.getProductsPage.mockResolvedValue({
      data: [
        linha(10, "123456", [{ gradeType: GRADE_TYPE.Brand, value: "M1" }]),
        linha(11, "2000000000770", []),
      ],
      total: 2,
    });

    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => {
      result.current.openDetail({
        id: 10,
        name: "COPO",
        price: 15.5,
        stock: 2,
        status: 2,
        barcode: "123456",
        hasSales: true,
        department: { id: 2 },
        category: { id: 5 },
        productGroup: { id: 1, name: "COPO", hasVariations: false },
        tags: [],
        images: [],
      });
    });
    act(() => result.current.setProductEditor((atual) => ({ ...atual, barcode: "77" })));

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: () => {} } as unknown as React.FormEvent);
    });

    await waitFor(() => expect(result.current.form.hasVariations).toBe(true));
    await waitFor(() => expect(result.current.variationDrafts.map((draft) => draft.id)).toEqual([10, 11]));
    expect(result.current.activeVariationKey).toBe("product-11");
    expect(result.current.variationDrafts[1].values).toEqual([]);
  });

  it("produto simples ganhando variação: a carga do grupo não apaga a linha da modal", async () => {
    // REGRESSÃO (produção, 12/09/2026 — produto 897 em admin.uaus.com.br):
    // "Configurar Variações" gerava a tabela e, um instante depois, ela voltava
    // a ter uma linha só, SEM a coluna da grade escolhida. O produto simples
    // salvo tem a tabela vazia (ele mora no `productEditor`), então marcar as
    // grades ligava `hasVariations` — e a query `products-by-group`, que
    // acabava de ser habilitada, devolvia o mesmo produto sem valor de grade
    // nenhum. O efeito que hidrata a tabela sobrescrevia o que a modal tinha
    // acabado de aplicar. Nada disso dava erro: a tela só desfazia sozinha.
    mocks.getProductsPage.mockResolvedValueOnce({
      data: [
        {
          id: 897,
          name: "CALCINHA INFANTIL LISA ALGODAO",
          description: "",
          price: 12.9,
          stock: 7,
          minStock: 2,
          status: 2,
          barcode: "7896725329402",
          productGroupId: 1,
          variationValues: [],
          canDelete: true,
        },
      ],
      total: 1,
    });

    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 897,
        name: "CALCINHA INFANTIL LISA ALGODAO",
        price: 12.9,
        barcode: "7896725329402",
        productGroup: { id: 1, name: "CALCINHA INFANTIL LISA ALGODAO", hasVariations: false },
        tags: [],
        images: [],
      });
    });

    expect(result.current.variationDrafts).toHaveLength(0);

    act(() => {
      result.current.applyGrades([{ type: GRADE_TYPE.Size, values: [] }]);
    });

    expect(result.current.variationDrafts).toHaveLength(1);
    expect(result.current.variationDrafts[0].id).toBe(897);

    // A query só é habilitada agora, com `hasVariations` ligado — e é a
    // resposta dela que sobrescrevia a linha.
    await waitFor(() => expect(mocks.getProductsPage).toHaveBeenCalled());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(result.current.variationDrafts).toHaveLength(1);
    expect(result.current.variationDrafts[0].id).toBe(897);
    expect(result.current.variationDrafts[0].barcode).toBe("7896725329402");
    expect(result.current.variationDrafts[0].values).toEqual([{ gradeType: GRADE_TYPE.Size, value: "" }]);
    // A coluna existe para a tabela e para a validação, mesmo sem valor.
    expect(result.current.selectedGrades).toEqual([{ type: GRADE_TYPE.Size, values: [] }]);
  });

  it("excluir a penúltima variação deixa a tela como produto simples, sem perder o cadastro", async () => {
    // Desde 14/10/2026 o servidor converte o produto em simples nessa hora. A
    // primeira versão reabria pelo `openDetail` com o GET /Products/{id} CRU —
    // sem grupo, categoria, tags e galeria — e a tela abria em branco, com um
    // toast falso de erro (achado da revisão adversarial).
    const variacao = (id: number, cor: string) => ({
      id,
      name: "BOLA",
      description: "",
      price: 9.9,
      stock: 3,
      minStock: 0,
      status: 2,
      barcode: `789000000${id}`,
      productGroupId: 1,
      variationValues: [{ gradeType: "Color", value: cor, displayOrder: 0 }],
      canDelete: true,
    });
    mocks.getProductsPage.mockResolvedValue({
      data: [variacao(10, "AZUL"), variacao(11, "VERDE")],
      total: 2,
    });
    // O shape REAL de GET /Products/{id}: o produto, sem grupo nem coleções.
    mocks.getProductById.mockResolvedValue({
      ...variacao(10, "AZUL"),
      name: "BOLA AZUL",
      variationValues: [],
    });

    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        ...variacao(10, "AZUL"),
        department: { id: 2 },
        category: { id: 5 },
        productGroup: { id: 1, name: "BOLA", hasVariations: true, showOnSite: true },
        tags: [],
        images: [],
      });
    });
    await waitFor(() => expect(result.current.variationDrafts).toHaveLength(2));

    const verde = result.current.variationDrafts.find((draft) => draft.id === 11)!;
    await act(async () => {
      await result.current.handleDeleteVariation(verde);
    });

    expect(result.current.form.hasVariations).toBe(false);
    expect(result.current.form.productGroupName).toBe("BOLA AZUL");
    expect(result.current.form.categoryId).toBe("5");
    expect(result.current.variationDrafts).toHaveLength(0);
    expect(result.current.productEditor.id).toBe(10);
    expect(result.current.productEditor.name).toBe("BOLA AZUL");
    expect(result.current.productEditor.barcode).toBe("78900000010");
  });

  it("should reset HasVariations correctly when toggled", () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.toggleHasVariations(true);
    });

    expect(result.current.form.hasVariations).toBe(true);
    expect(result.current.variationDrafts.length).toBe(0);
  });

  it("deve persistir descrição e visibilidade (showOnSite) do grupo ao salvar", async () => {
    // Regressão: persistGroup não enviava description (o PUT mandava null e o
    // backend apagava a descrição do banco) nem a visibilidade do switch.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    const mockProduct = {
      id: 10,
      name: "COPO VERDE",
      description: "",
      price: 15.5,
      stock: 2,
      minStock: 0,
      status: 2,
      barcode: "123456",
      department: { id: 2 },
      category: { id: 5 },
      productGroup: {
        id: 1,
        name: "COPO",
        description: "Descrição original",
        hasVariations: false,
        showOnSite: false,
      },
      tags: [],
      images: [],
    };

    act(() => {
      result.current.openDetail(mockProduct);
    });

    // O formulário carrega os valores persistidos do grupo
    expect(result.current.form.description).toBe("Descrição original");
    expect(result.current.form.isPublic).toBe(false);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: () => {} } as unknown as React.FormEvent);
    });

    // O salvamento é UMA chamada atômica: grupo e produto viajam juntos.
    expect(mocks.saveProductGroupWithProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: 1,
        categoryId: 5,
        name: "COPO",
        description: "Descrição original",
        hasVariations: false,
        products: [expect.objectContaining({ id: 10, name: "COPO VERDE" })],
      }),
    );
    // O "Exibir no site" que ninguém mexeu nesta tela não vai: omitido, o
    // servidor mantém o gravado — a lupa, ou outra aba, pode tê-lo ligado.
    expect(ultimoPayload().showOnSite).toBeUndefined();
  });

  it("depois de salvar a galeria mexida, o próximo salvar sem mexer não a manda de novo", async () => {
    // O ponto de partida passa a ser o que foi gravado: sem isso, a tela que
    // continua aberta depois do Salvar reenviaria a galeria a cada gravação.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 10,
        name: "COPO VERDE",
        description: "",
        price: 15.5,
        stock: 2,
        minStock: 0,
        status: 2,
        barcode: "123456",
        department: { id: 2 },
        category: { id: 5 },
        productGroup: { id: 1, name: "COPO", description: "", hasVariations: false, showOnSite: true },
        tags: [],
        images: [],
      });
    });
    act(() => {
      result.current.setImages([
        { name: "C", url: "blob:c", file: new File(["c"], "c.png", { type: "image/png" }) },
      ]);
    });

    await act(async () => {
      await result.current.handleSubmit();
    });
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(syncProductGroupImages).toHaveBeenCalledTimes(1);
  });

  it("manda o Exibir no site quando a pessoa mexeu nele nesta tela", async () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 10,
        name: "COPO VERDE",
        description: "",
        price: 15.5,
        stock: 2,
        minStock: 0,
        status: 2,
        barcode: "123456",
        department: { id: 2 },
        category: { id: 5 },
        productGroup: { id: 1, name: "COPO", description: "", hasVariations: false, showOnSite: false },
        tags: [],
        images: [],
      });
    });
    act(() => result.current.setForm((current) => ({ ...current, isPublic: true })));

    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(ultimoPayload().showOnSite).toBe(true);
  });

  it("deve preservar a posição escolhida para imagens novas ao salvar", async () => {
    // Regressão: as imagens recém-enviadas eram concatenadas no FIM da lista,
    // ignorando a ordem definida por drag-and-drop (a capa "pulava" de lugar).
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    const mockProduct = {
      id: 10,
      name: "COPO VERDE",
      description: "",
      price: 15.5,
      stock: 2,
      minStock: 0,
      status: 2,
      barcode: "123456",
      department: { id: 2 },
      category: { id: 5 },
      productGroup: { id: 1, name: "COPO", description: "", hasVariations: false, showOnSite: true },
      tags: [],
      images: [],
    };

    act(() => {
      result.current.openDetail(mockProduct);
    });

    // Usuário adiciona a imagem nova "C" e a arrasta para a primeira posição
    act(() => {
      result.current.setImages([
        { name: "C", url: "blob:c", file: new File(["c"], "c.png", { type: "image/png" }) },
        { imageId: 1, associationId: 100, name: "A", url: "a.png" },
        { imageId: 2, associationId: 101, name: "B", url: "b.png" },
      ]);
    });

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: () => {} } as unknown as React.FormEvent);
    });

    expect(createImageFromFile).toHaveBeenCalledTimes(1);
    // A ordem da tela é a ordem gravada: a primeira é a capa.
    expect(syncProductGroupImages).toHaveBeenCalledWith(expect.objectContaining({ imageIds: [99, 1, 2] }));
  });

  it("abrir grupo COM variações mostra a galeria do grupo — e salvar não a apaga", async () => {
    // REGRESSÃO (produção, 12/09/2026 — grupo 168): a foto aparecia na listagem
    // e não na tela de detalhe. O ramo com variações do `openDetail` fazia
    // `setImages([])`, resto de quando a foto pertencia ao SKU; a galeria é do
    // GRUPO desde 12/09 e o produto que chega já traz as fotos dele.
    //
    // O que não aparecia era pior: `PUT /ProductGroupImages/{id}` manda a lista
    // INTEIRA, então o primeiro Salvar naquela tela gravava galeria vazia e
    // apagava as fotos do grupo — sem erro, sem aviso, e a vitrine perdia a
    // capa.
    mocks.saveProductGroupWithProducts.mockResolvedValueOnce({
      group: { id: 1 },
      products: [
        { id: 10, canDelete: true },
        { id: 11, canDelete: true },
      ],
    });

    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    const comFoto = {
      id: 10,
      name: "CUECA INFANTIL CORES",
      description: "",
      price: 7,
      stock: 3,
      minStock: 0,
      status: 2,
      barcode: "789",
      department: { id: 2 },
      category: { id: 5 },
      productGroup: {
        id: 1,
        name: "CUECA INFANTIL CORES",
        description: "",
        hasVariations: true,
        showOnSite: true,
      },
      tags: [],
      images: [
        {
          associationId: 202,
          imageId: 483,
          displayOrder: 0,
          createdAt: "2026-09-12T00:00:00",
          updatedAt: null,
          image: { id: 483, name: "CUECA INFANTIL GG", url: "cueca.png" },
        },
      ],
      variationValues: [{ gradeType: 1, value: "G" }],
    };

    act(() => {
      result.current.openDetail(comFoto);
    });

    expect(result.current.galleryImages).toHaveLength(1);
    expect(result.current.galleryImages[0].imageId).toBe(483);

    // A segunda variação entra só para o submit passar da validação.
    act(() => {
      result.current.addVariationDraft({
        status: "2",
        barcode: "790",
        price: 7,
        values: [{ gradeType: 1, value: "GG" }],
      });
    });

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: () => {} } as unknown as React.FormEvent);
    });

    // A galeria que ninguém mexeu nesta tela nem vai: sem o PUT que troca a
    // lista inteira, a foto fica — e a que a lupa pôs em outra aba também.
    expect(syncProductGroupImages).not.toHaveBeenCalled();
    expect(result.current.galleryImages.map((image) => image.imageId)).toEqual([483]);
  });

  it("o Controlar estoque por variação abre como gravado e só vai ao salvar quando a pessoa mexe", async () => {
    // Como o "Exibir no site" (15/10/2026): aberto com o valor antigo, o editor
    // desfaria o que outra aba ligou.
    mocks.saveProductGroupWithProducts.mockResolvedValue({
      // O servidor manteve o gravado (ligado): o primeiro salvar não manda a flag.
      group: { id: 1, stockPerVariation: true },
      products: [
        { id: 10, canDelete: true },
        { id: 11, canDelete: true },
      ],
    });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail({
        id: 10,
        name: "CUECA BOXER INFANTIL",
        description: "",
        price: 12,
        stock: 3,
        minStock: 0,
        status: 2,
        barcode: "789",
        department: { id: 2 },
        category: { id: 5 },
        productGroup: {
          id: 1,
          name: "CUECA BOXER INFANTIL",
          description: "",
          hasVariations: true,
          stockPerVariation: true,
          showOnSite: true,
        },
        tags: [],
        images: [],
        variationValues: [{ gradeType: 1, value: "P" }],
      });
    });
    act(() => {
      result.current.addVariationDraft({
        status: "2",
        barcode: "790",
        price: 12,
        values: [{ gradeType: 1, value: "M" }],
      });
    });

    expect(result.current.form.stockPerVariation).toBe(true);

    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(
      (mocks.saveProductGroupWithProducts.mock.lastCall as unknown as [{ stockPerVariation?: boolean }])[0]
        .stockPerVariation,
    ).toBeUndefined();

    act(() => result.current.setForm((current) => ({ ...current, stockPerVariation: false })));
    await act(async () => {
      await result.current.handleSubmit();
    });
    expect(
      (mocks.saveProductGroupWithProducts.mock.lastCall as unknown as [{ stockPerVariation?: boolean }])[0]
        .stockPerVariation,
    ).toBe(false);
  });

  it("deve gravar a imagem anexada em grupo COM variações, na galeria do GRUPO", async () => {
    // REGRESSÃO (produção, 06/09/2026 — grupo 825): a galeria da aba Dados
    // escrevia sempre em `images`, o estado do produto SIMPLES, mesmo em grupo
    // com variações. O `handleSubmit`, no ramo com variações, só percorria
    // `variationDrafts` — a foto anexada não ia para lugar nenhum, o toast
    // dizia "Grupo e variações salvos" e ela sumia no recarregamento.
    //
    // Nada disso gerava erro. Desde 12/09/2026 a galeria é do GRUPO e o ramo
    // deixou de existir, mas o teste continua: ele trava o efeito observável —
    // a foto anexada na aba Dados tem que ser persistida.
    mocks.saveProductGroupWithProducts.mockResolvedValueOnce({
      group: { id: 1 },
      products: [
        { id: 10, canDelete: true },
        { id: 11, canDelete: true },
      ],
    });

    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    const variacao = {
      id: 10,
      name: "COPO INFANTIL",
      description: "",
      price: 9.9,
      stock: 0,
      minStock: 0,
      status: 2,
      barcode: "789",
      department: { id: 2 },
      category: { id: 5 },
      productGroup: { id: 1, name: "COPO INFANTIL", description: "", hasVariations: true, showOnSite: true },
      tags: [],
      images: [],
      variationValues: [{ gradeType: 1, value: "AZUL" }],
    };

    act(() => {
      result.current.openDetail(variacao);
    });

    expect(result.current.form.hasVariations).toBe(true);
    expect(result.current.variationDrafts).toHaveLength(1);

    // O cadastro com variações exige duas — a segunda entra para o submit não
    // parar na validação antes de chegar às imagens.
    act(() => {
      result.current.addVariationDraft({
        name: "COPO INFANTIL",
        status: "2",
        barcode: "790",
        values: [{ gradeType: 1, value: "VERDE" }],
      });
    });

    // O operador anexa a foto pela galeria da aba Dados — a MESMA galeria em
    // produto simples e em grupo com variações, e agora também o MESMO destino.
    act(() => {
      result.current.setGalleryImages([
        { name: "foto", url: "blob:foto", file: new File(["x"], "foto.png", { type: "image/png" }) },
      ]);
    });

    expect(result.current.galleryImages).toHaveLength(1);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: () => {} } as unknown as React.FormEvent);
    });

    expect(createImageFromFile).toHaveBeenCalledTimes(1);
    // UMA chamada, com o id do GRUPO — não uma por variação.
    expect(syncProductGroupImages).toHaveBeenCalledTimes(1);
    expect(syncProductGroupImages).toHaveBeenCalledWith({ productGroupId: 1, imageIds: [99] });
  });

  it("a galeria fica com as 3 primeiras fotos, na ordem (limite de 04/10/2026)", () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.setGalleryImages([1, 2, 3, 4].map((n) => ({ name: `foto ${n}`, url: `blob:${n}` })));
    });

    // O backend recusaria a quarta no salvar, longe do gesto que a acrescentou.
    expect(result.current.galleryImages.map((image) => image.name)).toEqual(["foto 1", "foto 2", "foto 3"]);
  });

  it("duas entradas seguidas na galeria somam, mesmo vindas do mesmo render (colagem durante a otimização)", () => {
    // Revisão de 04/10/2026: o limite calculava sobre a galeria da renderização
    // em que o gesto começou, e a segunda colagem apagava a primeira.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    const { setGalleryImages } = result.current;

    act(() => {
      setGalleryImages((current) => [...current, { name: "colada 1", url: "blob:1" }]);
      setGalleryImages((current) => [...current, { name: "colada 2", url: "blob:2" }]);
    });

    expect(result.current.galleryImages.map((image) => image.name)).toEqual(["colada 1", "colada 2"]);
  });

  it("deve manter a tela aberta depois de salvar um produto simples, ja com o id do grupo", async () => {
    // Desde 05/09/2026 o cadastro novo NAO fecha ao salvar: o operador segue
    // para a aba Estoque e lanca a entrada do que acabou de receber. Antes a
    // tela fechava e ele tinha que procurar o produto na lista para voltar.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail();
    });
    act(() => {
      result.current.setForm((current) => ({ ...current, categoryId: "5", productGroupName: "COPO" }));
      result.current.setProductEditor((current) => ({ ...current, name: "COPO", price: 10, status: "2" }));
    });
    expect(result.current.isDirty).toBe(true);

    let gravou = false;
    await act(async () => {
      gravou = await result.current.handleSubmit();
    });

    expect(gravou).toBe(true);
    expect(result.current.detailOpen).toBe(true);
    expect(result.current.editingGroupId).toBe(1);
    expect(result.current.productEditor.id).toBe(10);
    // O que esta na tela e o que o servidor gravou — nao conta mais como alterado.
    expect(result.current.isDirty).toBe(false);
  });

  it("deve devolver falso quando o servidor recusa, para o Avancar nao trocar de aba", async () => {
    mocks.saveProductGroupWithProducts.mockRejectedValueOnce(new Error("codigo de barras duplicado"));
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetail();
    });
    act(() => {
      result.current.setForm((current) => ({ ...current, categoryId: "5", productGroupName: "COPO" }));
      result.current.setProductEditor((current) => ({ ...current, name: "COPO", price: 10, status: "2" }));
    });

    let gravou = true;
    await act(async () => {
      gravou = await result.current.handleSubmit();
    });

    expect(gravou).toBe(false);
    expect(result.current.detailOpen).toBe(true);
    expect(result.current.editingGroupId).toBeNull();
  });
});

describe("o preço que mudou por fora (26/12/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** O que o salvar mandou de cada produto. */
  function produtosEnviados() {
    const [payload] = mocks.saveProductGroupWithProducts.mock.lastCall as unknown as [
      { products: Array<{ id: number; price: number; keepPrice?: boolean }> },
    ];
    return payload.products.map(({ id, price, keepPrice }) => ({ id, price, keepPrice }));
  }

  const linha = (id: number, price: number, cor?: string) => ({
    id,
    name: "COPO",
    description: "",
    price,
    stock: 2,
    minStock: 0,
    status: 2,
    barcode: `78900000000${id}`,
    productGroupId: 1,
    variationValues: cor ? [{ gradeType: GRADE_TYPE.Color, value: cor }] : [],
    canDelete: true,
    stockControlEnabled: true,
    hasSales: false,
  });

  const aberto = (id: number, price: number, cor?: string) => ({
    ...linha(id, price, cor),
    department: { id: 2 },
    category: { id: 5 },
    productGroup: { id: 1, name: "COPO", hasVariations: cor !== undefined, showOnSite: true },
    tags: [],
    images: [],
  });

  it("a entrada muda o preço com a tela aberta, e o Salvar seguinte não o desfaz", async () => {
    // REGRESSÃO (produção, 17/09/2026, grupo 917): a entrada pôs R$ 5,00 e, 4,7 s
    // depois, o Avançar devolveu os R$ 4,90 de quando a tela abriu. O produto saiu
    // assim numa venda.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail(aberto(10, 4.9)));

    act(() => result.current.syncFreshProduct({ id: 10, stock: 8, price: 5 }));

    expect(result.current.productEditor).toMatchObject({ price: 5, stock: 8 });
    expect(result.current.isDirty).toBe(false);
    await act(async () => void (await result.current.handleSubmit()));
    expect(produtosEnviados()).toEqual([{ id: 10, price: 5, keepPrice: true }]);
  });

  it("numa variação, só ela recebe o preço novo", async () => {
    mocks.getProductsPage.mockResolvedValue({
      data: [linha(10, 4.9, "AZUL"), linha(11, 4.9, "ROSA")],
      total: 2,
    });
    mocks.saveProductGroupWithProducts.mockResolvedValueOnce({
      group: { id: 1 },
      products: [
        { id: 10, canDelete: true },
        { id: 11, canDelete: true },
      ],
    });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail(aberto(10, 4.9, "AZUL")));
    await waitFor(() => expect(result.current.variationDrafts).toHaveLength(2));

    act(() => result.current.syncFreshProduct({ id: 11, stock: 8, price: 5 }));
    await act(async () => void (await result.current.handleSubmit()));

    expect(produtosEnviados()).toEqual([
      { id: 10, price: 4.9, keepPrice: true },
      { id: 11, price: 5, keepPrice: true },
    ]);
  });

  it("o preço digitado e ainda não salvo prevalece sobre o da entrada", async () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail(aberto(10, 4.9)));
    act(() => result.current.setProductEditor((current) => ({ ...current, price: 6 })));

    act(() => result.current.syncFreshProduct({ id: 10, stock: 8, price: 5 }));
    await act(async () => void (await result.current.handleSubmit()));

    expect(produtosEnviados()).toEqual([{ id: 10, price: 6, keepPrice: false }]);
  });

  it("mudado em outro aparelho, o preço fica como está no servidor e a tela passa a mostrá-lo", async () => {
    // Aberto a 4,90 no computador; a compra recebida no celular pôs 5,00; aqui se
    // corrigiu só a descrição.
    mocks.saveProductGroupWithProducts.mockResolvedValueOnce({
      group: { id: 1 },
      products: [{ id: 10, canDelete: true, price: 5 } as never],
    });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail(aberto(10, 4.9)));
    act(() => result.current.setForm((current) => ({ ...current, description: "300 ml" })));

    await act(async () => void (await result.current.handleSubmit()));

    expect(produtosEnviados()).toEqual([{ id: 10, price: 4.9, keepPrice: true }]);
    expect(result.current.productEditor.price).toBe(5);
  });

  it("cadastro novo e variação nova mandam sempre o preço digitado", async () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail());
    act(() => {
      result.current.setForm((current) => ({ ...current, categoryId: "5", productGroupName: "COPO" }));
      result.current.setProductEditor((current) => ({ ...current, name: "COPO", price: 10, status: "2" }));
    });

    await act(async () => void (await result.current.handleSubmit()));

    expect(produtosEnviados()).toEqual([{ id: null, price: 10, keepPrice: false }]);
  });

  it("reabrir o produto logo depois monta a tabela com o preço de agora, não com o guardado", async () => {
    mocks.getProductsPage.mockResolvedValue({
      data: [linha(10, 4.9, "AZUL"), linha(11, 4.9, "ROSA")],
      total: 2,
    });
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });
    act(() => result.current.openDetail(aberto(10, 4.9, "AZUL")));
    await waitFor(() => expect(result.current.variationDrafts).toHaveLength(2));

    // Sai sem salvar, como o botão de voltar faz, e a compra recebida muda o preço.
    act(() => {
      result.current.setDetailOpen(false);
      result.current.resetForm();
    });
    mocks.getProductsPage.mockResolvedValue({ data: [linha(10, 5, "AZUL"), linha(11, 5, "ROSA")], total: 2 });
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    act(() => result.current.openDetail(aberto(10, 4.9, "AZUL")));
    await waitFor(() => expect(result.current.variationDrafts).toHaveLength(2));
    expect(result.current.variationDrafts.map((draft) => draft.price)).toEqual([5, 5]);
  });

  it("salvar tira do cache o produto que a aba Estoque leu antes", async () => {
    // Com o preço velho guardado, a aba abria com ele, a entrada nova o sugeria e o
    // formulário o copiava de volta.
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["product-for-entry", 10], { id: 10, price: 4.9, stock: 2 });
    const { result } = renderHook(() => useProductEditor(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    act(() => result.current.openDetail(aberto(10, 4.9)));
    act(() => result.current.setProductEditor((current) => ({ ...current, price: 6 })));

    await act(async () => void (await result.current.handleSubmit()));

    expect(client.getQueryData(["product-for-entry", 10])).toBeUndefined();
  });
});

describe("cadastro a partir de uma compra", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const compra = {
    id: 5,
    createdAt: "2026-09-05T10:00:00",
    updatedAt: null,
    supplierId: 1,
    supplierName: "Shopee",
    productId: null,
    productGroupId: null,
    productName: "CANECA TERMICA",
    productBarcode: null,
    details: "500ml",
    purchaseLink: null,
    purchaseDate: "2026-09-05T00:00:00",
    quantity: 3,
    grossTotal: 120,
    finalTotal: 100,
    unitGross: 40,
    unitFinal: 33.33,
    adjustmentPercent: -16.67,
    status: "Pending",
    receivedAt: null,
    purchaseEntryId: null,
    userName: null,
    images: [{ imageId: 9, url: "produtos/caneca.jpg", displayOrder: 0 }],
    // Compra de produto novo: um item so, sem variacao vinculada ainda.
    items: [],
    costSplitManual: false,
    // Obrigatoria na compra de produto novo desde 13/09/2026, justamente para o
    // cadastro abrir com departamento e categoria ja escolhidos.
    categoryId: 7,
  };

  it("abre o cadastro novo preenchido pela compra e fecha a compra depois da entrada", async () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    // O catálogo de categorias precisa ter chegado: é dele que sai o
    // departamento, que não viaja na compra.
    await waitFor(() => expect(result.current.categories).toHaveLength(1));

    act(() => {
      result.current.openDetailFromPurchase(compra);
    });

    expect(result.current.detailOpen).toBe(true);
    expect(result.current.editingGroupId).toBeNull();
    expect(result.current.form.productGroupName).toBe("CANECA TERMICA");
    // A decisão foi tomada na compra; o recebimento não repete a pergunta.
    expect(result.current.form.categoryId).toBe("7");
    expect(result.current.form.departmentId).toBe("4");
    expect(result.current.form.description).toBe("500ml");
    expect(result.current.productEditor.name).toBe("CANECA TERMICA");
    // Sem preço sugerido na compra, cai na regra da loja: 40% de margem sobre o
    // custo unitário FINAL (33,33 / 0,6 = 55,55) — mas nunca acima do teto de
    // R$ 30 (22/10/2026). A margem que sobra aparece na cor dela.
    expect(result.current.productEditor.price).toBe(30);
    // As fotos entram JÁ enviadas (imageId): o salvar só cria a associação.
    expect(result.current.images).toEqual([
      { imageId: 9, name: "CANECA TERMICA", url: expect.stringContaining("caneca.jpg") },
    ]);
    expect(result.current.purchaseContext).toMatchObject({
      purchaseId: 5,
      supplierId: 1,
      quantity: 3,
      unitCost: 33.33,
    });
    // Preenchido pela compra não é "alterado pelo operador".
    expect(result.current.isDirty).toBe(false);

    await act(async () => {
      await result.current.completePurchaseReceipt(10, 77);
    });

    expect(mocks.markPurchaseReceived).toHaveBeenCalledWith(5, { productId: 10, purchaseEntryId: 77 });
    expect(result.current.purchaseContext).toBeNull();
  });

  it("o preço sugerido da compra manda sobre a regra dos 40%", () => {
    // Quem comprou já olhou para o custo e decidiu por quanto vende; recalcular
    // por cima disso descartaria a decisão.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetailFromPurchase({ ...compra, suggestedPrice: 49.9 });
    });

    expect(result.current.productEditor.price).toBe(49.9);
  });

  it("o código e a nota digitados na compra chegam prontos, e o código é conferido no catálogo", async () => {
    // O código veio sem ninguém digitar — e é a digitação que dispara a consulta.
    // Entre a compra e o recebimento outro cadastro pode ter ficado com ele, e o
    // achado tem que chegar à modal de conflito ANTES do salvar.
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

      act(() => {
        result.current.openDetailFromPurchase({
          ...compra,
          productBarcode: "7891234567895",
          invoiceNumber: "NF 4521",
        });
      });

      expect(result.current.productEditor.barcode).toBe("7891234567895");
      expect(result.current.purchaseContext).toMatchObject({ invoiceNumber: "NF 4521" });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(mocks.getProductsPage).toHaveBeenCalledWith(
        expect.objectContaining({ search: "7891234567895" }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("fechar a tela descarta o contexto da compra", () => {
    // Um cadastro aberto depois pela lista não pode herdar a entrada de um
    // pedido que não é dele.
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    act(() => {
      result.current.openDetailFromPurchase(compra);
    });
    act(() => {
      result.current.resetForm();
    });

    expect(result.current.purchaseContext).toBeNull();
    expect(result.current.form.productGroupName).toBe("");
  });

  it("sem contexto de compra, fechar o recebimento não chama a API", async () => {
    const { result } = renderHook(() => useProductEditor(), { wrapper: createWrapper() });

    await act(async () => {
      await result.current.completePurchaseReceipt(10, 77);
    });

    expect(mocks.markPurchaseReceived).not.toHaveBeenCalled();
  });
});
