import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui";
import { LabelBatchDeleteDialog } from "@/features/gondola-labels/components/LabelBatchDeleteDialog";
import { LabelBatchDetailsModal } from "@/features/gondola-labels/components/LabelBatchDetailsModal";
import { LabelBatchHistoryTable } from "@/features/gondola-labels/components/LabelBatchHistoryTable";
import { LabelItemsTable } from "@/features/gondola-labels/components/LabelItemsTable";
import { LabelPreviewCard } from "@/features/gondola-labels/components/LabelPreviewCard";
import { LabelProductSearch } from "@/features/gondola-labels/components/LabelProductSearch";
import { PromotionalBannerList } from "@/features/gondola-labels/components/PromotionalBannerList";
import { UausPlusLabelList } from "@/features/gondola-labels/components/UausPlusLabelList";
import { useLabelBatchHistory } from "@/features/gondola-labels/hooks/useLabelBatchHistory";
import { useLabelComposer } from "@/features/gondola-labels/hooks/useLabelComposer";
import { usePromotionalBanners, useUausPlusLabels } from "@/features/gondola-labels/hooks/useStickerList";
import { useScreenState } from "@/hooks/use-screen-state";

/**
 * Página de Etiquetas de Gôndola, em quatro abas (04/12/2026, pedidos do dono):
 * **Comum** monta e imprime lotes de etiquetas de preço em A4 (duas colunas),
 * **Promocional** imprime o banner amarelo de promoção para qualquer produto,
 * **Uaus+** imprime a etiqueta pequena de preço da parede Uaus+, e
 * **Histórico** reimprime os lotes da Comum — banner e Uaus+ não são gravados.
 *
 * Os hooks das abas moram AQUI, e não dentro delas: o Radix desmonta a aba
 * escondida, e a lista montada sumiria a cada troca de aba.
 */
export default function GondolaLabels() {
  const [tab, setTab] = useScreenState("gondola-labels.tab", "common");
  const composer = useLabelComposer();
  const banners = usePromotionalBanners();
  const uausPlus = useUausPlusLabels();
  const history = useLabelBatchHistory();

  return (
    <>
      <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:gap-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground sm:text-3xl">Etiquetas</h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Monte a lista (no celular, pela câmera, se quiser) e imprima em A4: etiqueta de preço na Comum,
            banner de promoção na Promocional e a etiqueta pequena da parede na Uaus+.
          </p>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-4">
          <TabsList className="w-fit">
            <TabsTrigger value="common">Comum</TabsTrigger>
            <TabsTrigger value="promotional">Promocional</TabsTrigger>
            <TabsTrigger value="uaus-plus">Uaus+</TabsTrigger>
            <TabsTrigger value="history">Histórico</TabsTrigger>
          </TabsList>

          <TabsContent value="common" className="flex flex-col gap-6">
            <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[340px_1fr] [&>*]:min-w-0">
              <LabelProductSearch
                search={composer.search}
                setSearch={composer.setSearch}
                onSubmit={composer.submitSearch}
                onClear={composer.clearSearch}
                results={composer.searchResults}
                isLoading={composer.isSearching}
                hasSearched={composer.hasSearched}
                hasFailed={composer.searchFailed}
                onAdd={composer.addFromSearch}
                onScanCode={composer.addByBarcode}
                disabled={!composer.canEdit}
                priceOf={composer.searchResultShelf}
              />
              <LabelItemsTable
                items={composer.items}
                description={composer.description}
                setDescription={composer.setDescription}
                totalLabels={composer.totalLabels}
                totalProducts={composer.totalProducts}
                printing={composer.printing}
                canGenerate={composer.canGenerate}
                disabled={!composer.canEdit}
                draft={{
                  loadState: composer.draftLoadState,
                  saveState: composer.draftSaveState,
                  savedAt: composer.draftSavedAt,
                  onRetryLoad: composer.retryDraftLoad,
                  onRetrySave: () => void composer.retryDraftSave(),
                }}
                onUpdate={composer.updateItem}
                onRemove={composer.removeItem}
                onClear={composer.clearBatch}
                onGenerate={composer.handleGenerate}
              />
            </div>

            {composer.previewLabels.length > 0 && (
              <div className="flex flex-col gap-3">
                <h2 className="text-lg font-semibold text-foreground">Pré-visualização</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {composer.previewLabels.map((label, index) => (
                    <LabelPreviewCard key={index} label={label} />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="promotional">
            <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[340px_1fr] [&>*]:min-w-0">
              <LabelProductSearch
                search={banners.search}
                setSearch={banners.setSearch}
                onSubmit={banners.submitSearch}
                onClear={banners.clearSearch}
                results={banners.searchResults}
                isLoading={banners.isSearching}
                hasSearched={banners.hasSearched}
                hasFailed={banners.searchFailed}
                onAdd={banners.addFromSearch}
                onScanCode={banners.addByBarcode}
                disabled={false}
                priceOf={banners.searchResultShelf}
              />
              <PromotionalBannerList
                items={banners.items}
                title={banners.title}
                onTitleChange={banners.setTitle}
                shelfOf={banners.shelfOf}
                priceInputOf={banners.priceInputOf}
                onUpdate={banners.updateItem}
                onRemove={banners.removeItem}
                onClear={banners.clear}
                bannerCount={banners.count}
                onPrint={banners.print}
              />
            </div>
          </TabsContent>

          <TabsContent value="uaus-plus">
            <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[340px_1fr] [&>*]:min-w-0">
              <LabelProductSearch
                search={uausPlus.search}
                setSearch={uausPlus.setSearch}
                onSubmit={uausPlus.submitSearch}
                onClear={uausPlus.clearSearch}
                results={uausPlus.searchResults}
                isLoading={uausPlus.isSearching}
                hasSearched={uausPlus.hasSearched}
                hasFailed={uausPlus.searchFailed}
                onAdd={uausPlus.addFromSearch}
                onScanCode={uausPlus.addByBarcode}
                disabled={false}
                priceOf={uausPlus.searchResultShelf}
              />
              <UausPlusLabelList
                items={uausPlus.items}
                title={uausPlus.title}
                onTitleChange={uausPlus.setTitle}
                shelfOf={uausPlus.shelfOf}
                priceInputOf={uausPlus.priceInputOf}
                onUpdate={uausPlus.updateItem}
                onRemove={uausPlus.removeItem}
                onClear={uausPlus.clear}
                count={uausPlus.count}
                onPrint={uausPlus.print}
              />
            </div>
          </TabsContent>

          <TabsContent value="history">
            <LabelBatchHistoryTable
              batchPage={history.batchPage}
              isLoading={history.isLoading}
              page={history.page}
              setPage={history.setPage}
              limit={history.limit}
              setLimit={history.setLimit}
              totalPages={history.totalPages}
              reprintingId={history.reprintingId}
              onViewDetails={history.setDetailsId}
              onReprint={history.handleReprint}
              onDeleteRequest={history.setDeleteTarget}
            />
          </TabsContent>
        </Tabs>
      </div>

      <LabelBatchDetailsModal
        open={history.detailsId !== null}
        onOpenChange={(open) => !open && history.setDetailsId(null)}
        batch={history.detailsBatch}
        isLoading={history.isDetailsLoading}
        reprinting={history.reprintingId !== null}
        onReprint={history.handleReprint}
      />

      <LabelBatchDeleteDialog
        batch={history.deleteTarget}
        deleting={history.deleting}
        onCancel={() => history.setDeleteTarget(null)}
        onConfirm={history.handleDelete}
      />
    </>
  );
}
