import { useState } from "react";
import { useLocation } from "wouter";
import { Loader2, Plus } from "lucide-react";
import { usePageTitle } from "@/hooks/use-page-title";
import { Button, ConfirmDialog } from "@workspace/ui";
import { aboveCoreLineQuestion } from "@/lib/uaus-plus";
import { useProductTable } from "@/features/products/hooks/useProductTable";
import { useProductEditor } from "@/features/products/hooks/useProductEditor";
import { useProductDetailFromUrl } from "@/features/products/hooks/useProductDetailFromUrl";
import { useProductDetailHistory } from "@/features/products/hooks/useProductDetailHistory";
import {
  detailTabFromUrl,
  stockCountFromUrl,
  stockProductIdFromUrl,
} from "@/features/products/product-detail-route";
import { ProductTable } from "@/features/products/components/ProductTable";
import { ProductDetailScreen } from "@/features/products/components/detail/ProductDetailScreen";
import { ProductDetailDiscardDialog } from "@/features/products/components/detail/ProductDetailDiscardDialog";
import { ProductHistoryModal } from "@/features/products/components/ProductHistoryModal";
import { ProductImageSearchModal } from "@/features/products/components/ProductImageSearchModal";
import { ProductListStockCount } from "@/features/products/components/ProductListStockCount";
import { useProductListStockCount } from "@/features/products/hooks/useProductListStockCount";
import { useListFirstPhotoSitePrompt } from "@/features/products/hooks/useListFirstPhotoSitePrompt";
import { FirstPhotoSiteDialog } from "@/features/products/components/detail/FirstPhotoSiteDialog";
import type { ProductTableRow } from "@/features/products/types";
import { LowStockAlert } from "@/features/low-stock/components/LowStockAlert";
import { AnomaliesShortcut } from "@/features/product-anomalies/components/AnomaliesShortcut";
import { StockCountShortcut } from "@/features/stock-count/components/StockCountShortcut";
import { SpotlightDialog } from "@/features/marketing-catalog/components/SpotlightDialog";
import { useSpotlightBanner } from "@/features/marketing-catalog/hooks/useSpotlightBanner";
import {
  promotionCreateForProductPathname,
  promotionDetailPathname,
} from "@/features/promotions/promotion-route";

/**
 * Página de Produtos: a listagem e, no lugar dela, o detalhe do produto.
 *
 * O cadastro era uma modal sobre a lista; virou TELA em 30/08/2026 (ver
 * `features/products/components/detail/ProductDetailScreen.tsx`) e ganhou rota
 * própria em 01/09/2026: `/produtos/<grupo>/detalhes`.
 *
 * Quem troca o que aparece continua sendo o `editor.detailOpen`, e a rota do
 * detalhe divide a entrada do `<Switch>` com a da listagem — as duas casam no
 * mesmo `<Route>` (ver `features/products/product-detail-route.ts`). É isso que
 * mantém a lista montada por trás, com filtro, página e busca intactos: com uma
 * entrada de rota para cada caminho, ir para o detalhe desmontaria a página e
 * voltar devolveria a pessoa a uma listagem recém-nascida.
 *
 * O que a tela empresta do navegador mora nos hooks, não aqui: o caminho na
 * barra de endereços e o voltar fechando o detalhe (`useProductDetailHistory`),
 * a abertura de quem chega por link (`useProductDetailFromUrl`, que também
 * responde pelo `?id=` de antes da rota e pelo `?editar=` do PDV) e o aviso de
 * alterações não salvas antes de sair (`isDirty` do editor).
 */
export default function Products() {
  const [, navigate] = useLocation();
  const table = useProductTable();
  // Contagem de estoque pela linha (pedido do dono, 23/09/2026).
  const stockCount = useProductListStockCount();
  // A primeira foto pela lupa também pergunta pelo site (pedido do dono, 23/09/2026).
  const sitePrompt = useListFirstPhotoSitePrompt();
  // Banner de destaque pelo menu da linha (pedido do dono, 04/11/2026). Mora na
  // feature do catálogo, que é quem desenha; a página liga as duas.
  const spotlight = useSpotlightBanner();
  const editor = useProductEditor();
  const [historyProductGroupId, setHistoryProductGroupId] = useState<number | null>(null);
  const [historyProductGroupName, setHistoryProductGroupName] = useState("");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [searchImageProduct, setSearchImageProduct] = useState<ProductTableRow | null>(null);
  // Saída suspensa esperando a confirmação de descartar alterações — pedida pelo
  // voltar do navegador ou pelos botões da própria tela.
  const [discardOpen, setDiscardOpen] = useState(false);
  // Aba em que o detalhe abre. Quem chega por `?aba=estoque` (o recebimento de
  // uma compra) abre direto nas entradas; os demais caminhos abrem em Dados. O
  // menu "Estoque" da listagem, que também caía ali, saiu em 23/09/2026.
  const [detailInitialTab, setDetailInitialTab] = useState<"dados" | "estoque">(detailTabFromUrl);
  // Variação que a aba de Estoque abre, quando a URL diz qual.
  const [detailStockProductId, setDetailStockProductId] = useState<number | null>(stockProductIdFromUrl);
  // O atalho "Corrigir estoque" do PDV abre a contagem junto (`?corrigir=1`).
  const [detailOpenStockCount, setDetailOpenStockCount] = useState<boolean>(stockCountFromUrl);

  function abrirDetalhe(product?: ProductTableRow, aba: "dados" | "estoque" = "dados") {
    setDetailInitialTab(aba);
    // Abrir OUTRO produto pela listagem apaga a variação que veio da URL: ela
    // valia para o produto daquele link, não para este.
    setDetailStockProductId(null);
    setDetailOpenStockCount(false);
    editor.openDetail(product);
  }

  // Quem chega por link cai direto no detalhe: a rota `/produtos/<grupo>/
  // detalhes`, o `?id=` de antes dela, e o `?editar=<produto>` do PDV e das
  // Etiquetas. O `resolvendo` segura a listagem enquanto isso.
  const { resolvendo: resolvendoDetalheDaUrl } = useProductDetailFromUrl({
    openDetail: editor.openDetail,
    openDetailFromPurchase: editor.openDetailFromPurchase,
  });

  // Com o detalhe aberto, o histórico ganha o NOME do produto no lugar de
  // "Produtos" — é o que distingue as cinco abas de cadastro que ficam abertas
  // ao mesmo tempo. Cadastro novo ainda não tem nome; até ganhar um, "Novo
  // produto" diz mais do que o nome da listagem.
  usePageTitle(editor.detailOpen ? editor.form.productGroupName.trim() || "Novo produto" : undefined);

  function fecharDetalhe() {
    setDiscardOpen(false);
    editor.setDetailOpen(false);
    editor.resetForm();
  }

  const { leaveDetail } = useProductDetailHistory({
    open: editor.detailOpen,
    productId: editor.editingGroupId,
    isDirty: editor.isDirty,
    close: fecharDetalhe,
    interceptClose: () => setDiscardOpen(true),
  });

  function pedirParaFechar() {
    if (editor.isDirty) {
      setDiscardOpen(true);
      return;
    }
    leaveDetail();
  }

  // A URL prometeu um detalhe: desenhar a listagem aqui seria mostrar por um
  // instante a tela que já se sabe que vai ser substituída.
  if (resolvendoDetalheDaUrl && !editor.detailOpen) {
    return (
      <>
        <div className="flex min-h-[60vh] w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </>
    );
  }

  if (editor.detailOpen) {
    return (
      <>
        <ProductDetailScreen
          editor={editor}
          initialTab={detailInitialTab}
          initialStockProductId={detailStockProductId}
          initialStockCount={detailOpenStockCount && detailInitialTab === "estoque"}
          onRequestClose={pedirParaFechar}
          onDeleted={leaveDetail}
          onSpotlight={(productGroupId, name, kind) => spotlight.openFor({ productGroupId, name }, kind)}
        />
        {/* O menu de ações do detalhe também abre os banners de destaque. */}
        <SpotlightDialog state={spotlight} />
        <ProductDetailDiscardDialog
          open={discardOpen}
          onCancel={() => setDiscardOpen(false)}
          onConfirm={leaveDetail}
        />
      </>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">Produtos</h1>
          </div>
          {/* No celular, dois por linha (pedido do dono, 25/12/2026): cada um na sua,
              os quatro empurravam a listagem para baixo da dobra. `1fr`, e não
              `grid-cols-2`, deixa a coluna do texto maior passar da metade num aparelho
              estreito. Sem nada para repor sobram três, e o último ocupa a linha. */}
          <div className="grid grid-cols-[1fr_1fr] gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            {/* Vermelho só com pendência; leva ao relatório de estoque baixo. */}
            <LowStockAlert variant="compact" />
            {/* Atalho para BI › Anomalias: corrigir cadastro parte daqui. */}
            <AnomaliesShortcut />
            {/* A conferência contínua (10/12/2026): contar o estoque aos poucos. */}
            <StockCountShortcut />
            <Button
              onClick={() => abrirDetalhe()}
              className="min-h-10 bg-primary px-2 text-[13px] text-primary-foreground hover-elevate odd:last:col-span-2 sm:min-h-9 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4" /> Adicionar
            </Button>
          </div>
        </div>

        <ProductTable
          isLoading={table.isLoading}
          search={table.search}
          setSearch={table.setSearch}
          departmentId={table.departmentId}
          setDepartmentId={table.setDepartmentId}
          departments={table.departments}
          categoryId={table.categoryId}
          setCategoryId={table.setCategoryId}
          categories={table.categories}
          status={table.status}
          setStatus={table.setStatus}
          statusOptions={table.statusOptions}
          onResetFilters={table.resetFilters}
          page={table.page}
          setPage={table.setPage}
          limit={table.limit}
          setLimit={table.setLimit}
          totalPages={table.totalPages}
          productPageTotal={table.productPage?.total || 0}
          enrichedProducts={table.enrichedProducts}
          onEdit={(product) => abrirDetalhe(product)}
          onDelete={(product) => {
            void editor.handleDeleteProductGroup(product.productGroupId);
          }}
          onViewHistory={(product) => {
            setHistoryProductGroupId(product.productGroupId);
            setHistoryProductGroupName(product.productGroup?.name || product.name);
            setHistoryModalOpen(true);
          }}
          onUpdatePrice={table.updateProductPrice}
          updatingPriceId={table.updatingPriceId}
          onSearchInternetImage={setSearchImageProduct}
          onStockCount={stockCount.openFor}
          // "Cadastrar promoção" leva à tela de Promoções com o produto já escolhido;
          // com uma promoção valendo, abre a edição dela (20/12/2026).
          onPromotion={(product, activePromotionId) =>
            navigate(
              activePromotionId
                ? promotionDetailPathname(activePromotionId)
                : promotionCreateForProductPathname(product.productGroupId, product.name),
            )
          }
          onSpotlight={(product, kind) =>
            spotlight.openFor({ productGroupId: product.productGroupId, name: product.name }, kind)
          }
        />
      </div>

      {/* Preço da célula acima de R$ 30: "É Uaus+?" (29/11/2026). "Revisar" desiste,
          e a célula volta a mostrar o preço gravado. */}
      <ConfirmDialog
        open={table.pendingAboveCoreLine !== null}
        onOpenChange={(aberto) => !aberto && table.cancelAboveCoreLinePrice()}
        {...aboveCoreLineQuestion(table.pendingAboveCoreLine?.newPrice ?? null)}
        details={table.pendingAboveCoreLine?.product.name}
        onConfirm={table.confirmAboveCoreLinePrice}
      />

      <ProductListStockCount state={stockCount} />
      <SpotlightDialog state={spotlight} />
      <FirstPhotoSiteDialog
        open={sitePrompt.open}
        immediate
        busy={sitePrompt.isPublishing}
        onPublish={sitePrompt.publish}
        onDismiss={sitePrompt.dismiss}
      />

      <ProductHistoryModal
        productGroupId={historyProductGroupId}
        productGroupName={historyProductGroupName}
        isOpen={historyModalOpen}
        onOpenChange={setHistoryModalOpen}
      />
      <ProductImageSearchModal
        productName={searchImageProduct?.name || ""}
        barcode={searchImageProduct?.barcode}
        isOpen={searchImageProduct !== null}
        onOpenChange={(open) => !open && setSearchImageProduct(null)}
        onSelectImage={async (imageUrl, thumbnailUrl) => {
          if (searchImageProduct) {
            await table.saveWebImageAsPrincipal(searchImageProduct, imageUrl, thumbnailUrl);
            // A linha como estava ANTES da foto: é ela que diz se esta foi a primeira.
            sitePrompt.offerFor(searchImageProduct);
          }
        }}
      />
    </>
  );
}
