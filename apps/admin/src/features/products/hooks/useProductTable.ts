import { useState, useMemo } from "react";
import { useDebounce } from "@workspace/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@workspace/ui";
import { describeApiError, formatCurrency, isAboveCoreLinePrice } from "@workspace/core";
import { getEnumOptions } from "@/services/core";

import { createImageFromFile, downloadWebImageAsFile } from "@/services/images.service";
import { upsertProduct, syncProductGroupImages } from "@/services/products.service";

import { optimizeImage } from "@/lib/imageOptimizer";
import { THUMBNAIL_USED_MESSAGE, withinImageLimit } from "@/lib/product-images";
import { STALE_TIME, useGetProductTable, type EnumOptionDto } from "@workspace/api-client-react";
import { useAllCategories, useAllDepartments, CATALOG_KEYS, RESOURCE_KEYS } from "@/hooks/use-catalog";
import { resolveShelfPromotion } from "@workspace/core";
import { useShelfPrice } from "@/hooks/use-shelf-price";
import { usePageInRange, useScreenPage, useScreenState } from "@/hooks/use-screen-state";
import { mapProductTableRow } from "./mapProductTableRow";
import type { ProductTableRow } from "../types";

/**
 * useProductTable
 *
 * Hook controlador da tabela de produtos: listagem paginada com busca, filtros
 * (departamento, categoria, status) e a edição de PREÇO direto na célula.
 *
 * A edição inline de preço existe porque corrigir preço é a operação mais
 * frequente da tela, e abrir a modal do produto para trocar um número era o
 * maior atrito do dia a dia. A de ESTOQUE foi removida em 31/08/2026: estoque
 * nasce de lote, e o lançamento simplificado (menu Estoque da linha e aba do
 * detalhe) pergunta custo e fornecedor — a célula editável gravava um ajuste
 * herdando o custo do último lote sem avisar.
 *
 * ## Por que a listagem virou UMA requisição (item 4.1)
 *
 * Este hook montava a página em CASCATA de quatro níveis, cada um esperando o
 * anterior:
 *
 * 1. `/ProductGroups` paginado — a página de grupos;
 * 2. `/Products?productGroupId=` — **uma requisição por grupo**;
 * 3. `/ProductTags?productId=` e `/ProductImages?productId=` — **duas por
 *    produto**;
 * 4. `/Images/{id}` — **uma por imagem distinta**.
 *
 * Mais os três catálogos completos (departamentos, categorias, etiquetas) só para
 * escrever nomes nas colunas. Numa página de 20 grupos com variações isso passava
 * de 200 requisições, e as quatro idas e voltas eram em SÉRIE: a primeira linha
 * só aparecia depois de todas. Como cada endpoint filtrava por um id de cada vez,
 * não havia conserto possível só no navegador — daí o endereço agregado
 * `GET /Products/table`, que devolve a linha pronta.
 *
 * Hoje a tela faz **duas** requisições: a página da tabela e o catálogo de status
 * (compartilhado e cacheado por 5 min).
 *
 * ## Virtualização: avaliada e descartada
 *
 * A tabela renderiza a página inteira de uma vez. O seletor oferece 20 (padrão),
 * 50 e 100 linhas — só o último passa da faixa em que virtualizar compensa, e
 * cada linha carrega menu de contexto, dropdown e hover card em portal, que
 * virtualização quebra de formas difíceis de perceber. Com a cascata removida, o
 * custo de uma linha voltou a ser só render. Se o seletor um dia oferecer 500,
 * refaça a conta.
 */
/**
 * Termo de busca vindo da URL (`/produtos?busca=...`).
 *
 * Existe para o PDV poder abrir esta tela já filtrada no produto que o operador
 * quer corrigir — sem isso, o link do balcão cairia numa lista sem filtro e a
 * pessoa teria que buscar de novo.
 *
 * Lido uma única vez, na montagem: depois disso quem manda é o campo de busca.
 * Reagir à URL continuamente desfaria o que o usuário digitasse.
 */
function initialSearchFromUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("busca")?.trim() ?? "";
}

export function useProductTable() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useScreenState("products.search", initialSearchFromUrl);
  const debouncedSearch = useDebounce(search, 300);
  const [departmentId, setDepartmentId] = useScreenState<number | undefined>(
    "products.department",
    undefined,
  );
  const [categoryId, setCategoryId] = useScreenState<number | undefined>("products.category", undefined);
  // Sem filtro de status (pedido do dono, 19/12/2026). Com o "Sem estoque"
  // automático, abrir em Ativo esconderia cada produto que acabasse.
  const [status, setStatus] = useScreenState<number | undefined>("products.status", undefined);
  const [limit, setLimit] = useScreenState("products.limit", 10);

  const { data: rawDepartments = [] } = useAllDepartments();
  const { data: rawCategories = [] } = useAllCategories();

  const { data: rawStatusOptions = [] } = useQuery<EnumOptionDto[]>({
    queryKey: ["product-status-options"],
    queryFn: () => getEnumOptions("/Products/enums/product-status"),
    staleTime: STALE_TIME.catalogo,
    refetchOnWindowFocus: false,
  });

  // Sem `sort` aqui: departamentos, categorias e status já chegam em ordem
  // alfabética da FONTE (`use-catalog` e `getEnumOptions`), que é onde a regra
  // vale para todos os selects do admin. O que sobrou é o filtro por
  // departamento, que é desta tela.
  const departments = rawDepartments;

  const categories = useMemo(
    () => (departmentId ? rawCategories.filter((c) => c.departmentId === departmentId) : rawCategories),
    [rawCategories, departmentId],
  );

  const statusOptions = rawStatusOptions;

  const handleSetDepartmentId = (newDeptId?: number) => {
    setDepartmentId(newDeptId);
    if (newDeptId && categoryId) {
      const cat = rawCategories.find((c) => c.id === categoryId);
      if (cat && cat.departmentId !== newDeptId) {
        setCategoryId(undefined);
      }
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setDepartmentId(undefined);
    setCategoryId(undefined);
    setStatus(undefined);
    setPage(1);
  };

  const [page, setPage] = useScreenPage("products.page", [debouncedSearch, departmentId, categoryId, status]);

  const { data: tablePage, isLoading } = useGetProductTable({
    search: debouncedSearch,
    departmentId,
    categoryId,
    status,
    page,
    limit,
  });
  usePageInRange(page, setPage, tablePage?.totalPages);

  /**
   * As linhas da página, já no vocabulário da tela.
   *
   * O nome `enrichedProducts` foi mantido porque é o que a página e a tabela
   * recebem por prop; o que mudou é a origem — antes era o cruzamento de cinco
   * consultas no navegador, agora é a resposta do servidor.
   */
  const { shelfPriceOf, rules, now } = useShelfPrice();

  const enrichedProducts = useMemo<ProductTableRow[]>(
    () =>
      (tablePage?.data ?? []).map((dto) => {
        const row = mapProductTableRow(dto);
        // O preço com a promoção que vale agora (pedido do dono, 05/10/2026). A
        // promoção é do GRUPO, e o percentual dá um preço por variação — por
        // isso cada variação tem o seu.
        return {
          ...row,
          shelf: shelfPriceOf(row.productGroupId, row.price),
          // A promoção que vale agora, para o "Editar promoção" do menu da linha.
          // Não sai do `shelf`, que vira "regular" também com a promoção existindo
          // mas sem mudar o preço (20/12/2026).
          activePromotionId: resolveShelfPromotion(rules, row.productGroupId, now)?.id ?? null,
          variations: row.variations.map((variation) => ({
            ...variation,
            shelf: shelfPriceOf(row.productGroupId, variation.price),
          })),
        };
      }),
    [tablePage?.data, shelfPriceOf, rules, now],
  );

  const totalPages = Math.max(1, Math.ceil((tablePage?.total || 0) / limit));
  const [updatingPriceId, setUpdatingPriceId] = useState<number | null>(null);

  /**
   * Converte o status da linha no código numérico que o PUT espera.
   *
   * O backend serializa enum ora por nome ("Active"), ora por código, e o catálogo
   * de status é a tabela de tradução. Sem isso a edição de preço mandaria o status
   * como texto e o produto voltaria com status inválido.
   */
  const getStatusNumber = (statusVal: ProductTableRow["status"]): number => {
    if (statusVal === undefined || statusVal === null) return 0;
    const statusStr = String(statusVal);
    const option = statusOptions.find(
      (opt) =>
        String(opt.id) === statusStr ||
        opt.value.toLowerCase() === statusStr.toLowerCase() ||
        opt.name.toLowerCase() === statusStr.toLowerCase(),
    );
    return option ? option.id : Number(statusVal);
  };

  /**
   * Invalida o que a edição inline muda.
   *
   * `RESOURCE_KEYS.products` alcança a tabela (`["products","table", …]`) porque
   * ela vive sob o prefixo do recurso. O histórico do grupo entra à parte: é a
   * única chave que não está sob esse prefixo e a edição grava uma linha nele.
   *
   * `["product-for-entry", id]` é de onde a aba Estoque tira o preço que põe no
   * formulário: guardado de antes desta edição, ele trazia o preço velho de volta.
   * Só marcar como vencido ainda o mostraria até a releitura chegar.
   */
  const invalidateAfterInlineEdit = async (productGroupId: number) => {
    queryClient.removeQueries({ queryKey: ["product-for-entry"], type: "inactive" });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["product-for-entry"] }),
      queryClient.invalidateQueries({ queryKey: RESOURCE_KEYS.products }),
      queryClient.invalidateQueries({ queryKey: ["product-group-history", productGroupId] }),
    ]);
  };

  /**
   * Preço digitado na célula que passa de R$ 30 num produto que estava até R$ 30,
   * esperando o "É um produto da Uaus+?" (29/11/2026, fim do teto). Sem a
   * pergunta, 29,90 digitado como 299,0 ia direto para o PDV e o site — antes a
   * API recusava. Produto que já era da Uaus+ não pergunta de novo.
   */
  const [pendingAboveCoreLine, setPendingAboveCoreLine] = useState<{
    product: ProductTableRow;
    newPrice: number;
  } | null>(null);

  /**
   * Atualiza o preço de venda do produto direto na célula.
   *
   * Zero não é preço: apagar o campo e sair gravava R$ 0,00, e o produto passava a
   * sair de graça no balcão e no site (varredura de 26/12/2026).
   */
  const updateProductPrice = async (product: ProductTableRow, newPrice: number) => {
    if (!(newPrice > 0)) {
      toast({
        title: "Informe um preço maior que zero.",
        description: `${product.name} continua por ${formatCurrency(product.price)}.`,
        variant: "destructive",
      });
      return;
    }
    if (isAboveCoreLinePrice(newPrice) && !isAboveCoreLinePrice(product.price)) {
      setPendingAboveCoreLine({ product, newPrice });
      return;
    }
    await saveProductPrice(product, newPrice);
  };

  /** "Sim, é Uaus+": grava o preço que esperava a pergunta. Fechada, não faz nada. */
  const confirmAboveCoreLinePrice = async () => {
    const pendente = pendingAboveCoreLine;
    if (pendente === null) return;
    setPendingAboveCoreLine(null);
    await saveProductPrice(pendente.product, pendente.newPrice);
  };

  const saveProductPrice = async (product: ProductTableRow, newPrice: number) => {
    setUpdatingPriceId(product.id);
    try {
      // A linha exibe o nome do GRUPO; o PUT tem que devolver o nome do PRODUTO,
      // que vem separado em `productName`. Mandar o nome exibido renomeia o
      // produto silenciosamente, com registro no histórico.
      await upsertProduct({
        id: product.id,
        productGroupId: product.productGroupId,
        name: product.productName,
        description: product.description,
        barcode: product.barcode,
        price: newPrice,
        minStock: product.minStock,
        status: getStatusNumber(product.status),
      });
      await invalidateAfterInlineEdit(product.productGroupId);
      toast({
        title: "Preço atualizado com sucesso!",
      });
    } catch (error) {
      console.error("Erro ao atualizar preco:", error);
      toast({
        title: "Erro ao atualizar preço",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    } finally {
      setUpdatingPriceId(null);
    }
  };

  /**
   * Baixa, otimiza e associa uma imagem da web como a principal (índice 0) do
   * produto, preservando as imagens atuais dele.
   */
  const saveWebImageAsPrincipal = async (
    product: ProductTableRow,
    webImageUrl: string,
    thumbnailUrl?: string,
  ) => {
    // O download passa pelo services/images: o proxy e o tratamento de 401
    // ficam num lugar só, em vez de repetidos aqui e no editor.
    let usedThumbnail = false;
    const file = await downloadWebImageAsFile(webImageUrl, product.name, {
      thumbnailUrl,
      onThumbnailUsed: () => (usedThumbnail = true),
    });

    const optimizedResult = await optimizeImage(file);
    if (optimizedResult.optimized) {
      toast({
        title: "Imagem otimizada",
        description: `${(optimizedResult.originalSize / 1024 / 1024).toFixed(2)}MB reduzido para ${(optimizedResult.optimizedSize / 1024).toFixed(0)}KB (economizou ${Math.round((1 - optimizedResult.optimizedSize / optimizedResult.originalSize) * 100)}%)`,
      });
    }

    const uploadedImage = await createImageFromFile({
      file: optimizedResult.file,
      name: product.name,
      type: 3,
    });

    // A galeria atual vem da própria linha — antes custava uma consulta por
    // produto da página. A nova entra como CAPA e as antigas descem; com o
    // limite de 3 fotos (04/10/2026), a última sai — mandar quatro seria
    // recusado pelo backend, e a capa não trocaria.
    await syncProductGroupImages({
      productGroupId: product.productGroupId,
      imageIds: withinImageLimit([uploadedImage.id, ...product.images.map((image) => image.imageId)]),
    });

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: RESOURCE_KEYS.products }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.productGroupImages }),
      queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.images }),
    ]);

    // A tela mostra um aviso por vez: o da miniatura ocupa o lugar do de sucesso.
    toast(usedThumbnail ? THUMBNAIL_USED_MESSAGE : { title: "Imagem principal atualizada com sucesso!" });
  };

  return {
    search,
    setSearch,
    departmentId,
    setDepartmentId: handleSetDepartmentId,
    departments,
    categoryId,
    setCategoryId,
    categories,
    status,
    setStatus,
    statusOptions,
    resetFilters: handleResetFilters,
    page,
    setPage,
    limit,
    setLimit,
    isLoading,
    productPage: tablePage,
    enrichedProducts,
    totalPages,
    updatingPriceId,
    updateProductPrice,
    /** O preço da célula que espera o "É Uaus+?"; "Revisar" volta ao preço antigo. */
    pendingAboveCoreLine,
    confirmAboveCoreLinePrice,
    cancelAboveCoreLinePrice: () => setPendingAboveCoreLine(null),
    saveWebImageAsPrincipal,
  };
}
