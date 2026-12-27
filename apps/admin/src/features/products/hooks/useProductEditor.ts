import { useCallback, useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProductById, getProductsPage } from "@/services/products.service";

import { buildProductCollections } from "@/services/mappers";
import {
  GRADE_TYPE,
  buildPublicImageUrl,
  enumCode,
  getGetPurchasesQueryKey,
  markPurchaseReceived,
  getGetPurchaseBudgetQueryKey,
  type GradeTypeCode,
  type ProductVariationValueDto,
  type PurchaseDto,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError, suggestedSalePrice } from "@workspace/core";
import type {
  LocalImage,
  ProductGroupForm,
  ProductEditorForm,
  ProductGrade,
  PurchaseContext,
  SavedBaseline,
  VariationDraft,
} from "../types";
import { createEmptyProductEditor } from "./editor/utils";
import { withFreshProduct, withFreshProducts, withServerPrice, type FreshProduct } from "../lib/serverPrice";
import { gradesDasVariacoes } from "../lib/variationGrades";

import { useBarcodeLookup } from "./editor/useBarcodeLookup";
import { usePurchaseProductConflict } from "./editor/usePurchaseProductConflict";
import { useProductForm } from "./editor/useProductForm";
import { useProductVariations } from "./editor/useProductVariations";
import { useProductImages } from "./editor/useProductImages";
import { imageLimitMessage, MAX_PRODUCT_IMAGES, withinImageLimit } from "@/lib/product-images";
import { useProductSubmit } from "./editor/useProductSubmit";
import { useReactivatedStatusSync } from "./editor/useReactivatedStatusSync";
import { useStockControl } from "./editor/useStockControl";
import { CATALOG_KEYS, RESOURCE_KEYS, useAllImages, useAllProductGroupImages } from "@/hooks/use-catalog";

export function useProductEditor() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [detailOpen, setDetailOpen] = useState(false);
  /** A compra que originou este cadastro, quando ele veio de `?compra=`. Ver `openDetailFromPurchase`. */
  const [purchaseContext, setPurchaseContext] = useState<PurchaseContext | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
  const [loadedGroupId, setLoadedGroupId] = useState<number | null>(null);
  const [activeVariationKey, setActiveVariationKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /**
   * Há alterações não salvas na tela aberta.
   *
   * É o que alimenta o aviso ao sair (`beforeunload`, confirmação ao fechar e a
   * intercepção do voltar do navegador). Sujam o formulário só os setters
   * ENVIADOS à tela; o carregamento e o salvar usam os setters crus.
   */
  const [dirty, setDirty] = useState(false);
  /** Espelho de `detailOpen` legível dentro de handlers, sem esperar efeito. */
  const detailOpenRef = useRef(false);
  /** O grupo aberto, legível depois de um `await` (ver `virarProdutoSimples`). */
  const editingGroupIdRef = useRef<number | null>(null);

  const [images, setImages] = useState<LocalImage[]>([]);
  // A galeria mais recente para o aviso do limite (`applyGalleryUpdate`), que
  // roda em chamadas assíncronas e não pode ler a da renderização antiga.
  const latestImagesRef = useRef<LocalImage[]>([]);
  useEffect(() => {
    latestImagesRef.current = images;
  }, [images]);
  /**
   * O "Exibir no site" e a galeria como o servidor os tinha quando o cadastro
   * abriu, ou no último salvar. O salvar só manda os dois quando a pessoa mexeu
   * neles NESTA tela: a lupa da listagem, ou outra aba, pode tê-los mudado no
   * meio tempo, e mandados com o valor antigo eles desfaziam a mudança em
   * silêncio (23/09/2026). `null` no cadastro novo — aí tudo vai.
   */
  const [savedBaseline, setSavedBaseline] = useState<SavedBaseline | null>(null);
  const [form, setForm] = useState<ProductGroupForm>({
    departmentId: "",
    categoryId: "",
    productGroupName: "",
    description: "",
    hasVariations: false,
    isPublic: true,
    notes: "",
  });
  const [productEditor, setProductEditor] = useState<ProductEditorForm>(createEmptyProductEditor());
  const [variationDrafts, setVariationDrafts] = useState<VariationDraft[]>([]);
  /**
   * Grades deste produto e os valores de cada uma, DERIVADOS das variações.
   *
   * Não é estado nem catálogo: as variações já carregam os valores, venham da
   * matriz recém-gerada ou do servidor. Guardar à parte exigiria um efeito para
   * sincronizar ao abrir um produto salvo — e a tabela mostraria as colunas de
   * grade só depois de um render a mais.
   */
  const selectedGrades = useMemo(() => gradesDasVariacoes(variationDrafts), [variationDrafts]);

  // Entrada que reativa a variação aberta não pode ser desfeita pelo próximo Salvar.
  useReactivatedStatusSync(setProductEditor, setVariationDrafts);

  useEffect(() => {
    detailOpenRef.current = detailOpen;
  }, [detailOpen]);

  useEffect(() => {
    editingGroupIdRef.current = editingGroupId;
  }, [editingGroupId]);

  /** Marca a tela como alterada. Ignorado se o detalhe nem está aberto. */
  function markDirty() {
    if (detailOpenRef.current) setDirty(true);
  }

  /** Limpa a marcação — usado ao abrir um produto e após salvar. */
  function markClean() {
    setDirty(false);
  }

  const productForm = useProductForm({
    form,
    setForm,
    productEditor,
    setProductEditor,
    setEditingGroupId,
    setLoadedGroupId,
    setActiveVariationKey,
    setVariationDrafts,
    setImages,
  });

  const {
    data: groupProductsPage,
    isFetching: isFetchingGroupProducts,
    refetch: refetchGroupProducts,
  } = useQuery({
    queryKey: ["products-by-group", editingGroupId],
    enabled: detailOpen && editingGroupId != null && form.hasVariations,
    queryFn: () =>
      getProductsPage({
        productGroupId: editingGroupId ?? undefined,
        page: 1,
        limit: 200,
      }),
    // Sem cache entre uma abertura e outra (26/12/2026): a tabela de variações é
    // preenchida com a PRIMEIRA resposta, e a guardada trazia o preço de antes da
    // entrada, do recebimento ou da contagem que ninguém invalidou aqui.
    staleTime: 0,
    gcTime: 0,
  });

  const { data: imagesCatalog = [] } = useAllImages();

  const { data: productGroupImagesAll = [] } = useAllProductGroupImages();

  /**
   * O código bipado já é de um produto, e este cadastro veio de uma compra.
   *
   * O `limparCodigo` é o setter CRU: apagar o campo é consequência do "Corrigir
   * o código", não gesto de edição — sujar o formulário por causa dele faria a
   * saída perguntar se quer descartar o que ninguém digitou.
   */
  const purchaseConflict = usePurchaseProductConflict({
    limparCodigo: () => setProductEditor((current) => ({ ...current, barcode: "" })),
  });

  /**
   * Código de barras já cadastrado carrega o produto existente na tela.
   *
   * Só em cadastro NOVO: na edição o operador já escolheu o produto, e trocá-lo
   * no meio da digitação jogaria fora o que ele preencheu. `openDetail` é
   * declaração de função, então já existe aqui — a chamada abaixo é hoisted.
   *
   * Vindo de uma COMPRA o achado desemboca na modal de conflito, que manda
   * ajustar o vínculo lá — ver `usePurchaseProductConflict`.
   */
  const { lookupBarcode } = useBarcodeLookup({
    podeCarregar: detailOpen && editingGroupId === null,
    carregarProduto: openDetail,
    vindoDeCompra: purchaseContext !== null,
    aoAcharVindoDeCompra: (achado) => {
      if (!purchaseContext) return;
      purchaseConflict.reportConflict({
        ...achado,
        purchaseName: purchaseContext.productName,
        purchaseId: purchaseContext.purchaseId,
      });
    },
    productGroups: productForm.productGroups,
    categories: productForm.categories,
    departments: productForm.departments,
    tags: productForm.tags,
    productTags: productForm.productTags,
    images: imagesCatalog,
    productGroupImages: productGroupImagesAll,
  });

  const enrichedGroupProducts = useMemo(() => {
    const groupProducts = groupProductsPage?.data ?? [];
    return buildProductCollections({
      products: groupProducts,
      productGroups: productForm.productGroups,
      categories: productForm.categories,
      departments: productForm.departments,
      tags: productForm.tags,
      productTags: productForm.productTags,
      images: imagesCatalog,
      productGroupImages: productGroupImagesAll,
    }).enrichedProducts;
  }, [
    productForm.categories,
    productForm.departments,
    groupProductsPage?.data,
    imagesCatalog,
    productForm.productGroups,
    productGroupImagesAll,
    productForm.productTags,
    productForm.tags,
  ]);

  /**
   * Invalida tudo que reflete um produto salvo, excluído ou reordenado.
   *
   * `RESOURCE_KEYS.products` é o que alcança a TABELA. Desde o item 4.1 ela é uma
   * query só, registrada como `["products","table", params]`; a chave
   * `["product-groups-page"]`, que a listagem em cascata usava, deixou de existir
   * e foi retirada daqui. Invalidar a chave errada não quebra nada visível —
   * compila, roda, e a tela mostra o preço antigo depois de salvar.
   *
   * `["products-by-group", id]` continua na lista porque é a query da TELA DE
   * DETALHE (a lista de variações), não da tabela.
   *
   * `["product-for-entry", id]` é o produto como a aba Estoque o lê, e o preço
   * dele vai para a entrada nova e volta para este formulário. A que ninguém está
   * mostrando SAI do cache: só invalidada, a aba ainda abriria com o preço de antes
   * do salvar (26/12/2026).
   */
  async function invalidateProductQueries(groupId?: number | null) {
    queryClient.removeQueries({ queryKey: ["product-for-entry"], type: "inactive" });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["product-for-entry"] }),
      queryClient.invalidateQueries({ queryKey: RESOURCE_KEYS.products }),
      queryClient.invalidateQueries({ queryKey: ["products-page"] }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.productGroups }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.productTags }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.productGroupImages }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.images }),
      queryClient.invalidateQueries({ queryKey: ["products-by-group", groupId ?? editingGroupId] }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.tags }),
      queryClient.invalidateQueries({ queryKey: ["product-group-history", groupId ?? editingGroupId] }),
    ]);
  }

  const productVariations = useProductVariations({
    form,
    setForm,
    productEditor,
    variationDrafts,
    setVariationDrafts,
    activeVariationKey,
    setActiveVariationKey,
    defaultStatus: productForm.defaultStatus,
    editingGroupId,
    invalidateProductQueries,
    refetchGroupProducts,
    onBecameSimple: virarProdutoSimples,
  });

  /**
   * `updateVariationDraft` que suja o formulário. Envolver aqui, e não lá dentro,
   * mantém TODO o critério de sujeira neste hook — inclusive para as imagens da
   * variação, que chegam por ele via `useProductImages`.
   */
  function updateVariationDraft(key: string, updater: (draft: VariationDraft) => VariationDraft) {
    markDirty();
    productVariations.updateVariationDraft(key, updater);
  }

  /**
   * O único funil de entrada da galeria: arquivo escolhido, colagem e busca na
   * web passam por aqui. Acima de {@link MAX_PRODUCT_IMAGES} (04/10/2026), as
   * primeiras ficam e um aviso diz quantas ficaram de fora — o backend recusaria
   * a quarta foto no salvar, e o erro chegaria longe do gesto que o causou.
   *
   * O corte mora DENTRO do atualizador funcional: os chamadores somam à
   * galeria depois de um `await` (otimizar, baixar), e calcular sobre a galeria
   * da renderização em que o gesto começou perdia a primeira de duas colagens
   * seguidas e ressuscitava a foto removida durante a otimização (revisão de
   * 04/10/2026). O aviso é efeito colateral e fica fora do atualizador, que o
   * React pode chamar duas vezes; ele lê a galeria mais recente pelo ref.
   */
  function applyGalleryUpdate(update: React.SetStateAction<LocalImage[]>) {
    const resolve = (current: LocalImage[]) => (typeof update === "function" ? update(current) : update);

    const previsto = resolve(latestImagesRef.current);
    if (previsto.length > MAX_PRODUCT_IMAGES) {
      toast({ ...imageLimitMessage(previsto.length - MAX_PRODUCT_IMAGES), variant: "warning" });
    }

    setImages((current) => {
      const next = withinImageLimit(resolve(current));
      latestImagesRef.current = next;
      return next;
    });
  }

  const productImagesHook = useProductImages({ setImages: applyGalleryUpdate });

  const stockControl = useStockControl({ form, setForm, productEditor, variationDrafts, markDirty });

  const productSubmit = useProductSubmit({
    form,
    editingGroupId,
    setEditingGroupId,
    productEditor,
    setProductEditor,
    variationDrafts,
    setVariationDrafts,
    images,
    setImages,
    setActiveVariationKey,
    setSaving,
    invalidateProductQueries,
    refetchGroupProducts,
    productTags: productForm.productTags,
    getStatusNumber: productForm.getStatusNumber,
    markClean,
    savedBaseline,
    setSavedBaseline,
    setForm,
    onBarcodeSplit: reloadAfterBarcodeSplit,
  });

  function toVariationDraft(product: any): VariationDraft {
    return {
      key: `product-${product.id}`,
      id: product.id,
      name: product.name,
      description: product.description || "",
      price: product.price,
      savedPrice: product.price,
      stock: product.stock || 0,
      minStock: product.minStock || 0,
      stockControlEnabled: product.stockControlEnabled,
      stockControlDisabledReason: product.stockControlDisabledReason ?? null,
      forecastStatus: product.forecastStatus ?? null,
      monthlySalesMedian: product.monthlySalesMedian ?? null,
      status: productForm.getStatusIdAsString(product.status),
      tagIds: product.tags.map((tag: any) => tag.id),
      barcode: product.barcode || "",
      hasSales: product.hasSales ?? false,
      // O servidor devolve os valores de grade já na ordem de exibição.
      values: (product.variationValues ?? []).map((value: ProductVariationValueDto) => ({
        gradeType: enumCode(value.gradeType, GRADE_TYPE) as GradeTypeCode,
        value: value.value,
      })),
      images: productImagesHook.toLocalImages(product.images),
      canDelete: product.canDelete,
      costPrice: product.costPrice ?? undefined,
    };
  }

  /**
   * Recarrega a tela depois que salvar trocou o código de um cadastro COM venda
   * (22/10/2026): o servidor deixou o código antigo neste cadastro, como a
   * variação de marca M1 (M2…), e criou outra variação com o código novo. O produto
   * simples passou a ter variações, e a tabela precisa das duas.
   *
   * A ordem importa. A lista do grupo é buscada ANTES de liberar a hidratação da
   * tabela (`loadedGroupId`): liberada antes, ela se refaria com a lista velha —
   * sem a variação nova — e não se refaria de novo quando a nova chegasse. O
   * rascunho provisório com a chave da variação nova impede o efeito do grupo sem
   * variações de criar uma linha temporária no meio do caminho, e deixa a nova
   * selecionada quando a tabela chegar.
   */
  async function reloadAfterBarcodeSplit(newProductId: number) {
    const chave = `product-${newProductId}`;
    setForm((current) => ({ ...current, hasVariations: true }));
    setProductEditor(createEmptyProductEditor(productForm.defaultStatus));
    setVariationDrafts((atual) =>
      atual.length > 0
        ? atual
        : [
            {
              ...createEmptyProductEditor(productForm.defaultStatus),
              key: chave,
              id: newProductId,
              name: form.productGroupName,
              images: [],
              canDelete: false,
              values: [],
            },
          ],
    );
    setActiveVariationKey(chave);
    await refetchGroupProducts();
    setLoadedGroupId(null);
  }

  /**
   * Completa o controle de estoque do produto simples aberto pela LISTAGEM.
   *
   * A linha da tabela (`GET /Products/table`) não traz o controle nem a
   * classificação da rotina diária, e sem eles a aba Opcionais mostrava
   * "Controlar estoque" ligado num produto desligado pelo relatório. Uma leitura
   * de `GET /Products/{id}` completa os quatro campos — pelo setter CRU, porque
   * carregar não é editar. O preço vem junto: o da linha pode ter minutos de idade.
   * Só aplica se o produto aberto ainda for o mesmo.
   */
  /**
   * A tela passa a mostrar como SIMPLES o produto que ficou com uma variação só
   * (o servidor já o converteu ao excluir a outra, 14/10/2026).
   *
   * Não reabre pelo `openDetail`: o `GET /Products/{id}` devolve o produto cru,
   * sem grupo, categoria, tags nem galeria, e o `openDetail` espera o produto
   * montado pela listagem — com ele a tela abria em branco e sem foto. Aqui o
   * que a tela já tem fica (departamento, categoria, galeria, "Exibir no site" e
   * as edições ainda não salvas da variação que sobrou); do servidor vem só o
   * NOME novo, que ganhou o valor da grade. A sujeira do formulário também fica:
   * edição pendente continua pendente.
   *
   * Só aplica se o mesmo produto continua aberto — a leitura é assíncrona.
   */
  async function virarProdutoSimples(restante: VariationDraft) {
    const grupoAberto = editingGroupIdRef.current;
    const dto = await getProductById(restante.id as number).catch(() => null);
    if (!detailOpenRef.current || editingGroupIdRef.current !== grupoAberto) return;

    const nome = dto?.name ?? restante.name;
    setForm((atual) => ({ ...atual, productGroupName: nome, hasVariations: false }));
    setProductEditor({
      id: restante.id,
      name: nome,
      description: restante.description,
      price: restante.price,
      savedPrice: restante.savedPrice,
      stock: restante.stock,
      minStock: restante.minStock,
      stockControlEnabled: restante.stockControlEnabled,
      stockControlDisabledReason: restante.stockControlDisabledReason ?? null,
      forecastStatus: restante.forecastStatus ?? null,
      monthlySalesMedian: restante.monthlySalesMedian ?? null,
      status: restante.status,
      tagIds: restante.tagIds,
      barcode: restante.barcode,
      hasSales: restante.hasSales,
    });
    setVariationDrafts([]);
    setActiveVariationKey(null);
  }

  function completarControleDeEstoque(productId: number) {
    void getProductById(productId)
      .then((dto) => {
        if (!dto) return;
        setProductEditor((atual) =>
          atual.id === productId
            ? {
                ...withServerPrice(atual, dto.price),
                stockControlEnabled: dto.stockControlEnabled,
                stockControlDisabledReason: dto.stockControlDisabledReason ?? null,
                forecastStatus: dto.forecastStatus ?? null,
                monthlySalesMedian: dto.monthlySalesMedian ?? null,
                // A linha da listagem não traz se o código já vendeu; sem isto o
                // campo ficava editável e o salvar inteiro era recusado (fase 4).
                hasSales: dto.hasSales ?? atual.hasSales,
              }
            : atual,
        );
      })
      .catch(() => {
        // Sem a leitura, a tela fica como a linha trouxe: nada é gravado por
        // isso, porque o salvar só manda o controle quando a pessoa mexe nele.
      });
  }

  function openDetail(product?: any) {
    setDirty(false);
    if (product) {
      setEditingGroupId(product.productGroup?.id ?? product.productGroupId);
      setForm({
        departmentId: product.department?.id.toString() ?? "",
        categoryId: product.category?.id.toString() ?? "",
        productGroupName: product.productGroup?.name ?? "",
        description: product.productGroup?.description || "",
        hasVariations: product.productGroup?.hasVariations ?? false,
        stockPerVariation: product.productGroup?.stockPerVariation ?? false,
        isPublic: product.productGroup?.showOnSite ?? true,
        notes: product.productGroup?.notes || "",
      });

      /*
        A galeria é do GRUPO desde 12/09/2026 (`product_group_images`), e o
        produto que chega aqui já traz as fotos DELE — de qualquer variação, são
        as mesmas. Por isso ela é carregada FORA do ramo.

        Dentro do ramo com variações estava um `setImages([])`, resto de quando
        a foto pertencia ao SKU e a galeria da tela era a do produto simples.
        Ele fazia duas coisas, e só uma aparecia: a tela de detalhe abria sem
        foto nenhuma (a listagem mostrava, porque lê o catálogo do grupo) e,
        pior, o primeiro Salvar gravava a galeria VAZIA — o
        `PUT /ProductGroupImages/{id}` manda a lista inteira, então lista vazia
        apaga as fotos do grupo, sem erro e sem aviso.
      */
      // Galeria anterior ao limite de 3 (04/10/2026): as primeiras, na ordem de
      // exibição, que são as que o produto mantém — a capa não muda.
      const galeria = withinImageLimit(productImagesHook.toLocalImages(product.images));
      setImages(galeria);
      setSavedBaseline({
        showOnSite: product.productGroup?.showOnSite ?? true,
        stockPerVariation: product.productGroup?.stockPerVariation ?? false,
        imageIds: galeria.flatMap((image) => (image.imageId ? [image.imageId] : [])),
      });

      if (product.productGroup?.hasVariations) {
        const draft = toVariationDraft(product);
        setVariationDrafts([draft]);
        setActiveVariationKey(draft.key);
        setProductEditor(createEmptyProductEditor(productForm.defaultStatus));
      } else {
        setProductEditor({
          id: product.id,
          name: product.name,
          description: product.description || "",
          price: product.price,
          savedPrice: product.price,
          stock: product.stock || 0,
          minStock: product.minStock || 0,
          stockControlEnabled: product.stockControlEnabled,
          stockControlDisabledReason: product.stockControlDisabledReason ?? null,
          forecastStatus: product.forecastStatus ?? null,
          monthlySalesMedian: product.monthlySalesMedian ?? null,
          status: productForm.getStatusIdAsString(product.status),
          tagIds: product.tags.map((tag: any) => tag.id),
          barcode: product.barcode || "",
          // A linha da listagem não traz; o detalhe aberto por link (ProductDto) traz.
          hasSales: (product as { hasSales?: boolean }).hasSales ?? false,
        });
        setVariationDrafts([]);
        setActiveVariationKey(null);
        const semVendaNaLinha = (product as { hasSales?: boolean }).hasSales === undefined;
        if ((product.stockControlEnabled === undefined || semVendaNaLinha) && product.id)
          completarControleDeEstoque(product.id);
      }
    } else {
      productForm.resetForm();
      setSavedBaseline(null);
    }
    setDetailOpen(true);
  }

  /**
   * Abre o cadastro de produto NOVO preenchido por uma compra.
   *
   * É o segundo caminho do "Lançar recebimento" (`features/purchases`): a compra
   * de algo que ainda não existe no cadastro traz nome, detalhes, fotos e o
   * custo — e o operador completa código de barras, departamento, categoria e
   * variações.
   *
   * O preço vem do que a COMPRA decidiu cobrar, quando ela decidiu: quem
   * comprou já olhou para o custo e para a margem, e recalcular por cima disso
   * descartaria a decisão. Sem preço na compra, cai na sugestão de 40% sobre o
   * custo unitário FINAL, pela mesma regra da entrada (`suggestedPrice`). Nos
   * dois casos é sugestão, não imposição.
   *
   * As fotos entram como imagens JÁ enviadas (`imageId`): são as mesmas do
   * catálogo de imagens, e o salvar só cria a associação — sem novo upload.
   * O contexto da compra fica guardado para a aba Estoque abrir a entrada
   * preenchida e, gravada, fechar a compra.
   */
  function openDetailFromPurchase(purchase: PurchaseDto) {
    setDirty(false);
    productForm.resetForm();
    // Departamento e categoria vêm da COMPRA desde 13/09/2026: eles passaram a
    // ser obrigatórios lá justamente para o cadastro abrir pronto aqui. O
    // departamento não é gravado em lugar nenhum — sai da categoria, e serve
    // para filtrar a lista abaixo dele.
    const categoria = productForm.categories.find((item) => item.id === purchase.categoryId);
    setForm({
      departmentId: categoria ? String(categoria.departmentId) : "",
      categoryId: categoria ? String(categoria.id) : "",
      productGroupName: purchase.productName,
      description: purchase.details ?? "",
      hasVariations: false,
      isPublic: true,
      notes: "",
    });
    setProductEditor({
      ...createEmptyProductEditor(productForm.defaultStatus),
      name: purchase.productName,
      // Nunca acima do teto de R$ 30 da loja (22/10/2026).
      price: purchase.suggestedPrice || suggestedSalePrice(purchase.unitFinal) || 0,
      // O código digitado na compra (24/09/2026): é com ele que o produto nasce.
      barcode: purchase.productBarcode ?? "",
    });
    setImages(
      withinImageLimit(
        purchase.images.map((image) => ({
          imageId: image.imageId,
          name: purchase.productName,
          url: buildPublicImageUrl(image.url),
        })),
      ),
    );
    setPurchaseContext({
      purchaseId: purchase.id,
      supplierId: purchase.supplierId,
      quantity: purchase.quantity,
      unitCost: purchase.unitFinal,
      paidTotal: purchase.finalTotal,
      productName: purchase.productName,
      invoiceNumber: purchase.invoiceNumber ?? null,
      receivingInstructions: purchase.receivingInstructions ?? null,
    });
    setDetailOpen(true);
    // O código veio pronto, sem ninguém digitar — e é a digitação que dispara a
    // consulta. Entre a compra e o recebimento outro cadastro pode ter ficado com
    // ele; consultar aqui leva o achado à mesma modal do bipe, antes do salvar.
    if (purchase.productBarcode) lookupBarcode(purchase.productBarcode);
  }

  /**
   * Fecha a compra que originou o cadastro, depois que a entrada foi gravada.
   *
   * Chamado pela aba Estoque com o id da entrada. Sem contexto de compra não
   * faz nada — é o caminho normal de todo cadastro que não veio de compra.
   */
  async function completePurchaseReceipt(productId: number, purchaseEntryId: number) {
    if (!purchaseContext) return;

    try {
      await markPurchaseReceived(purchaseContext.purchaseId, { productId, purchaseEntryId });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetPurchasesQueryKey() }),
        // A entrada gravada antes contava como entrada direta na faixa de compras;
        // ligada à compra, deixa de contar (contrato do financeiro, seção 4).
        queryClient.invalidateQueries({ queryKey: getGetPurchaseBudgetQueryKey() }),
      ]);
      toast({
        title: "Compra lançada",
        description: `A compra de ${purchaseContext.productName} passou a Lançado, vinculada a este produto.`,
      });
      setPurchaseContext(null);
    } catch (error) {
      toast({
        title: "Entrada gravada, mas a compra não foi fechada",
        description: describeApiError(error, "Feche a compra pela tela de Compras."),
        error,
        variant: "destructive",
      });
    }
  }

  useEffect(() => {
    if (!detailOpen) return;
    setProductEditor((current) =>
      current.status ? current : { ...current, status: productForm.defaultStatus },
    );
  }, [productForm.defaultStatus, detailOpen]);

  useEffect(() => {
    if (!detailOpen || !form.hasVariations) return;
    setVariationDrafts((current) => {
      if (current.length > 0) return current;
      const draft: VariationDraft = {
        ...createEmptyProductEditor(productForm.defaultStatus),
        key: `temp-${Math.random().toString(36).substring(2, 9)}`,
        name: form.productGroupName.trim(),
        images: [],
        canDelete: true,
        values: [],
      };
      setActiveVariationKey(draft.key);
      return [draft];
    });
  }, [productForm.defaultStatus, form.hasVariations, form.productGroupName, detailOpen]);

  useEffect(() => {
    if (
      !detailOpen ||
      !form.hasVariations ||
      !editingGroupId ||
      enrichedGroupProducts.length === 0 ||
      loadedGroupId === editingGroupId
    ) {
      return;
    }

    // Por id CRESCENTE: o servidor ordena os produtos por NOME, e o nome é o do
    // grupo em todas as variações — ou seja, sem critério nenhum, na ordem que o
    // Postgres devolver. A tabela da aba Dados e o seletor da aba Estoque
    // (`opcoesDeVariacao`) precisam concordar, e a mais antiga primeiro é a que
    // carrega o estoque de antes de o produto ganhar grade.
    const drafts = [...enrichedGroupProducts].sort((um, outro) => um.id - outro.id).map(toVariationDraft);
    setVariationDrafts(drafts);
    setActiveVariationKey((current) => current ?? drafts[0]?.key ?? null);
    setLoadedGroupId(editingGroupId);
  }, [editingGroupId, enrichedGroupProducts, form.hasVariations, detailOpen, loadedGroupId]);

  /**
   * O saldo e o preço FRESCOS do produto aberto na aba Estoque. Atualiza o
   * formulário com os setters crus — o servidor já está assim, e a troca não pode
   * sujar a tela. Sem o saldo (15/10/2026), o "Total do produto" voltava ao de
   * quando a tela abriu ao trocar de variação depois de uma entrada; sem o preço
   * (26/12/2026), o campo seguia com o de antes dela. Estável (`useCallback`): a
   * aba o chama num efeito.
   */
  const syncFreshProduct = useCallback((fresh: FreshProduct) => {
    setProductEditor((current) => withFreshProduct(current, fresh));
    setVariationDrafts((current) => withFreshProducts(current, fresh));
  }, []);

  return {
    detailOpen,
    setDetailOpen,
    isDirty: dirty,
    form,
    setForm: (update: React.SetStateAction<ProductGroupForm>) => {
      markDirty();
      setForm(update);
    },
    productEditor,
    setProductEditor: (update: React.SetStateAction<ProductEditorForm>) => {
      markDirty();
      setProductEditor(update);
    },
    variationDrafts,
    syncFreshProduct,
    /** Código numérico do status de um rascunho (`useProductForm.getStatusNumber`). */
    getStatusNumber: productForm.getStatusNumber,
    activeVariationKey,
    setActiveVariationKey,
    images,
    setImages: (update: React.SetStateAction<LocalImage[]>) => {
      markDirty();
      setImages(update);
    },

    /**
     * A galeria da aba **Dados** — UMA, do GRUPO, com ou sem variações.
     *
     * Havia duas até 12/09/2026, e a escolha entre elas morava aqui porque
     * errá-la não gerava erro: até 06/09/2026 a galeria ficava fixa no estado do
     * produto SIMPLES mesmo em grupo com variações, o `handleSubmit` só
     * percorria os `variationDrafts`, e a foto recém-anexada não era gravada em
     * lugar nenhum — o toast dizia "Grupo e variações salvos" e no F5 seguinte
     * ela sumia.
     *
     * A foto passou a pertencer ao grupo (`product_group_images`), e o ramo
     * deixou de existir: não há mais alvo errado para escolher.
     */
    galleryImages: images,
    setGalleryImages: (update: React.SetStateAction<LocalImage[]>) => {
      markDirty();
      applyGalleryUpdate(update);
    },
    handleGalleryFileSelection: (event: React.ChangeEvent<HTMLInputElement>) => {
      markDirty();
      return productImagesHook.handleFileSelection(event);
    },
    reorderGalleryImage: (oldIndex: number, newIndex: number) => {
      markDirty();
      productImagesHook.reorderProductImage(oldIndex, newIndex);
    },
    saving,
    departments: productForm.departments,
    categories: productForm.categories,
    filteredCategories: productForm.filteredCategories,
    tags: productForm.tags,
    statusOptions: productForm.statusOptions,
    selectableStatusOptions: productForm.selectableStatusOptions,
    isFetchingGroupProducts,
    editingGroupId,
    openDetail,
    openDetailFromPurchase,
    purchaseContext,
    completePurchaseReceipt,
    lookupBarcode,
    /** O código bipado já tem dono, e este cadastro veio de uma compra. */
    purchaseConflict: purchaseConflict.conflict,
    goToConflictingPurchase: purchaseConflict.goToPurchase,
    dismissPurchaseConflict: purchaseConflict.dismissConflict,
    resetForm: () => {
      // Fechar a tela descarta o contexto da compra: um cadastro aberto depois
      // pela lista não pode herdar a entrada de um pedido que não é dele.
      setPurchaseContext(null);
      purchaseConflict.clearConflict();
      productForm.resetForm();
    },
    registerTag: productForm.registerTag,
    updateVariationDraft,
    /** O interruptor "Controlar estoque" e o mínimo padrão da loja. */
    stockControl,

    moveProductImage: (index: number, direction: -1 | 1) => {
      markDirty();
      productImagesHook.moveProductImage(index, direction);
    },
    reorderProductImage: (oldIndex: number, newIndex: number) => {
      markDirty();
      productImagesHook.reorderProductImage(oldIndex, newIndex);
    },
    handleSimpleFileSelection: (event: React.ChangeEvent<HTMLInputElement>) => {
      markDirty();
      return productImagesHook.handleFileSelection(event);
    },
    toggleHasVariations: (checked: boolean) => {
      markDirty();
      productForm.toggleHasVariations(checked);
    },
    addVariationDraft: (initialValues?: Partial<VariationDraft>) => {
      markDirty();
      productVariations.addVariationDraft(initialValues);
    },
    handleDeleteVariation: (draft: VariationDraft) => {
      markDirty();
      return productVariations.handleDeleteVariation(draft);
    },
    handleDeleteProductGroup: productForm.handleDeleteProductGroup,
    handleSubmit: productSubmit.handleSubmit,
    toLocalImages: productImagesHook.toLocalImages,
    selectedGrades,
    applyGrades: (grades: ProductGrade[]) => {
      markDirty();
      /*
        Produto SIMPLES virando produto com variações: a primeira linha da
        tabela é ele mesmo, criada agora pelo `applyGrades` com o id que já
        tem. O grupo passa a ter variações, o que LIGA a query
        `products-by-group` — e o efeito que hidrata a tabela com a resposta
        sobrescreveria essa linha pela versão do servidor, que não conhece a
        coluna recém-escolhida. Era o relato do produto 897 em produção
        (12/09/2026): a tabela nascia com uma linha só, sem coluna de grade, e
        o que a modal tinha acabado de aplicar sumia.

        Marcar o grupo como já carregado é honesto: a linha da tela É o produto
        do grupo, com id e tudo. Quem traz gente nova para a tabela daqui em
        diante é o "Acrescentar variação".
      */
      if (variationDrafts.length === 0 && editingGroupId != null) setLoadedGroupId(editingGroupId);
      productVariations.applyGrades(grades);
    },
    changeGradeType: (de: GradeTypeCode, para: GradeTypeCode) => {
      markDirty();
      productVariations.changeGradeType(de, para);
    },
  };
}
