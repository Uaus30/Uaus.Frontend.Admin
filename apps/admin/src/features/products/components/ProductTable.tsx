import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui";
import { Badge } from "@workspace/ui";
import { PRODUCT_STATUS, enumCode } from "@workspace/api-client-react";
import { Button, cn } from "@workspace/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";
import { buildPublicImageUrl } from "@/services/core";
import {
  Edit2,
  ImageIcon,
  Loader2,
  Search,
  Trash2,
  AlertTriangle,
  MoreVertical,
  History,
  ChevronDown,
  ChevronRight,
  ClipboardList,
} from "lucide-react";
import type { CategoryDto, DepartmentDto, EnumOptionDto } from "@workspace/api-client-react";
import { useScreenState } from "@/hooks/use-screen-state";
import type { ProductTableRow, SpotlightBannerKind } from "../types";
import { productDetailPathname } from "../product-detail-route";
import { canCountStock } from "../hooks/useProductListStockCount";
import { ProductPriceCell } from "./ProductPriceCell";
import { ProductStockCell } from "./ProductStockCell";
import { ProductTableFilters } from "./ProductTableFilters";
import { ProductTableVariations } from "./ProductTableVariations";
import { SpotlightContextItems, SpotlightDropdownItems } from "./ProductSpotlightMenuItems";
import { PromotionContextItem, PromotionDropdownItem } from "./ProductPromotionMenuItem";
import { useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui";
import { ImageHoverZoom } from "@workspace/ui";
import { Dialog, DialogContent, DialogTitle } from "@workspace/ui";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@workspace/ui";

type ProductTableProps = {
  isLoading: boolean;
  search: string;
  setSearch: (value: string) => void;
  departmentId?: number;
  setDepartmentId: (value?: number) => void;
  departments: DepartmentDto[];
  categoryId?: number;
  setCategoryId: (value?: number) => void;
  categories: CategoryDto[];
  status?: number;
  setStatus: (value?: number) => void;
  statusOptions: EnumOptionDto[];
  onResetFilters: () => void;
  page: number;
  setPage: (value: number | ((current: number) => number)) => void;
  limit: number;
  setLimit: (value: number) => void;
  totalPages: number;
  productPageTotal: number;
  enrichedProducts: ProductTableRow[];
  onEdit: (product: ProductTableRow) => void;
  onDelete: (product: ProductTableRow) => void;
  onViewHistory?: (product: ProductTableRow) => void;
  /**
   * "Corrigir estoque" direto da linha — a contagem física. Ausente, o item não
   * aparece.
   */
  onStockCount?: (product: ProductTableRow) => void;
  /**
   * "Cadastrar promoção" (ou "Editar promoção", com uma valendo agora): leva à
   * tela de Promoções (20/12/2026). Recebe o produto e o id da promoção ativa,
   * nulo quando não há. Ausente, o item não aparece.
   */
  onPromotion?: (product: ProductTableRow, activePromotionId: number | null) => void;
  onUpdatePrice?: (product: ProductTableRow, newPrice: number) => Promise<void>;
  updatingPriceId?: number | null;
  onSearchInternetImage?: (product: ProductTableRow) => void;
  /**
   * Os banners de destaque do produto (04/11/2026): novidade sempre, promocional
   * com promoção ativa, reposição com compra da semana. Ausente, os itens não
   * aparecem.
   */
  onSpotlight?: (product: ProductTableRow, kind: SpotlightBannerKind) => void;
};

/** Colunas da tabela — o `colSpan` da linha aninhada precisa cobrir todas. */
const COLUNAS_DA_TABELA = 9;

/**
 * O rótulo "VARIAÇÕES" da linha, que abre e fecha a lista aninhada.
 *
 * Ele já existia como aviso ("o preço e o estoque desta linha não contam a
 * história toda") e virou o próprio caminho para ver a história — em vez de um
 * ícone novo, que seria mais uma coisa na linha para procurar. Aparece duas
 * vezes, no preço e no estoque, porque é nas duas colunas que a linha resume
 * várias variações; clicar em qualquer um dos dois abre a mesma lista.
 */
function BotaoVariacoes({
  aberto,
  quantidade,
  onToggle,
  className,
}: {
  aberto: boolean;
  quantidade: number;
  onToggle: () => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={aberto}
      title={aberto ? "Ocultar as variações" : `Ver as ${quantidade} variações`}
      className={cn(
        "mt-0.5 flex w-max items-center gap-0.5 text-[10px] font-semibold uppercase transition-colors hover:underline",
        className,
      )}
    >
      {aberto ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      Variações
    </button>
  );
}

export function ProductTable({
  isLoading,
  search,
  setSearch,
  departmentId,
  setDepartmentId,
  departments,
  categoryId,
  setCategoryId,
  categories,
  status,
  setStatus,
  statusOptions,
  onResetFilters,
  page,
  setPage,
  limit,
  setLimit,
  totalPages,
  productPageTotal,
  enrichedProducts,
  onEdit,
  onDelete,
  onViewHistory,
  onStockCount,
  onPromotion,
  onUpdatePrice,
  updatingPriceId,
  onSearchInternetImage,
  onSpotlight,
}: ProductTableProps) {
  const [productToDelete, setProductToDelete] = useState<ProductTableRow | null>(null);
  const [selectedImage, setSelectedImage] = useState<{ url: string; name: string } | null>(null);
  /**
   * Grupos com a lista de variações aberta, por id.
   *
   * Estado da TELA, não da URL: é um detalhe de leitura, e um link com meia
   * dúzia de linhas abertas não diz nada a quem o recebe. Trocar de página ou de
   * filtro fecha tudo, porque o componente remonta a lista — e uma linha aberta
   * de um grupo que saiu do filtro não teria onde aparecer.
   */
  const [gruposAbertos, setGruposAbertos] = useScreenState<number[]>("products.expandedGroups", []);

  function alternarVariacoes(productGroupId: number) {
    setGruposAbertos((atuais) =>
      atuais.includes(productGroupId)
        ? atuais.filter((id) => id !== productGroupId)
        : [...atuais, productGroupId],
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-lg shadow-black/5">
      <ProductTableFilters
        search={search}
        setSearch={setSearch}
        departmentId={departmentId}
        setDepartmentId={setDepartmentId}
        departments={departments}
        categoryId={categoryId}
        setCategoryId={setCategoryId}
        categories={categories}
        status={status}
        setStatus={setStatus}
        statusOptions={statusOptions}
        onResetFilters={onResetFilters}
      />

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-3 md:px-6 md:py-4 w-16">Imagem</th>
              <th className="px-3 py-3 md:px-6 md:py-4 lg:min-w-[250px]">Nome</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Departamento</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Categoria</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Preço</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Estoque</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Tags</th>
              <th className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">Status</th>
              <th className="px-3 py-3 md:px-6 md:py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                </td>
              </tr>
            ) : (
              enrichedProducts.map((product, index) => {
                const mainImage = product.images[0]?.image;
                const aberto = gruposAbertos.includes(product.productGroupId);

                return (
                  <ContextMenu key={`${product.id}-${index}`}>
                    <ContextMenuTrigger asChild>
                      <tr className="border-b border-border/50 transition-colors hover:bg-muted/20">
                        <td className="px-3 py-3 md:px-6 md:py-4">
                          <div className="relative h-10 w-10 group/img w-max">
                            {mainImage ? (
                              <ImageHoverZoom
                                src={buildPublicImageUrl(mainImage.url)}
                                alt={mainImage.name}
                                className="h-10 w-10 rounded-lg border border-border/50 object-cover cursor-pointer hover:opacity-80 transition-opacity"
                                onClick={() => setSelectedImage({ url: mainImage.url, name: mainImage.name })}
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted/50">
                                <ImageIcon className="h-4 w-4 text-muted-foreground/50" />
                              </div>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onSearchInternetImage?.(product);
                              }}
                              aria-label="Buscar imagem na internet"
                              className="absolute -bottom-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow transition-transform hover:scale-110 active:scale-95 lg:-bottom-1.5 lg:-right-1.5 lg:h-5 lg:w-5"
                              title="Buscar imagem na internet (pelo nome e código de barras)"
                            >
                              <Search className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                        {/* O nome é um LINK de verdade, e não um `<td onClick>`.
                            Só assim ctrl+clique, ⌘+clique, shift+clique, o botão
                            do meio e o "abrir em nova aba" do menu de contexto do
                            navegador funcionam — nenhum deles passa por onClick, e
                            com o div clicável a listagem prendia a pessoa numa aba
                            só. O clique simples continua sendo navegação da SPA:
                            o href existe para o navegador, não para recarregar a
                            página. */}
                        <td className="px-3 py-3 md:px-6 md:py-4 font-medium text-foreground">
                          <a
                            href={productDetailPathname(product.productGroupId)}
                            className="cursor-pointer transition-colors hover:text-primary hover:underline"
                            onClick={(event) => {
                              // Clique com modificador é do navegador: abrir na
                              // SPA aqui ANULARIA a nova aba que a pessoa pediu.
                              if (
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey ||
                                event.altKey ||
                                event.button !== 0
                              ) {
                                return;
                              }
                              event.preventDefault();
                              onEdit(product);
                            }}
                          >
                            {product.name}
                          </a>
                          {/* Celular e tablet: as colunas de preço, estoque e
                              situação somem (convenção "esconder coluna, nunca
                              rolar"), e o essencial delas vem aqui, embaixo do
                              nome. O corte é no `lg` desde 06/10/2026: no `md` a
                              barra lateral já aparece e as nove colunas voltavam
                              a rolar de lado — no tablet e no celular deitado. O
                              preço do produto simples se edita aqui também, a
                              mesma célula da coluna: é o que o dono mais corrige
                              pelo celular (até 06/10/2026 o resumo era só
                              leitura, e o corte no `lg` tirava a edição rápida
                              até do tablet). */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal lg:hidden">
                            <span className="font-semibold text-orange-500">
                              <ProductPriceCell
                                product={product}
                                onUpdatePrice={onUpdatePrice}
                                updatingPriceId={updatingPriceId}
                              />
                            </span>
                            <ProductStockCell
                              variant="text"
                              stock={product.stock}
                              stockCountedAt={product.stockCountedAt}
                              atMinimumStock={product.atMinimumStock}
                              needsRestock={product.needsRestock}
                              purchaseInTransit={product.purchaseInTransit}
                            />
                            {enumCode(product.status, PRODUCT_STATUS) !== PRODUCT_STATUS.Active && (
                              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                {statusOptions.find(
                                  (option) => option.id === enumCode(product.status, PRODUCT_STATUS),
                                )?.name ?? "—"}
                              </Badge>
                            )}
                            {product.productGroup?.hasVariations && (
                              <BotaoVariacoes
                                aberto={aberto}
                                quantidade={product.variationCount}
                                onToggle={() => alternarVariacoes(product.productGroupId)}
                                // Pílula de 28px no toque: o rótulo de 10px era o
                                // único jeito de abrir as variações no celular.
                                className="mt-0 rounded-full border border-orange-500/40 px-2.5 py-1 text-[11px] text-orange-500"
                              />
                            )}
                          </div>
                        </td>
                        <td className="hidden px-3 py-3 text-muted-foreground lg:table-cell md:px-6 md:py-4">
                          {product.department?.name || "-"}
                        </td>
                        <td className="hidden px-3 py-3 text-muted-foreground lg:table-cell md:px-6 md:py-4">
                          {product.category?.name || "-"}
                        </td>
                        <td className="hidden px-3 py-3 font-medium text-orange-500 lg:table-cell md:px-6 md:py-4">
                          {/* O preço da linha é o de UMA das variações (a de
                              maior id); o rótulo avisa disso e, desde
                              12/09/2026, abre a lista com o de cada uma. Desde
                              05/10/2026 ele já vem com a promoção que vale
                              agora — ver `ProductPriceCell`. */}
                          <ProductPriceCell
                            product={product}
                            onUpdatePrice={onUpdatePrice}
                            updatingPriceId={updatingPriceId}
                            variationsToggle={
                              <BotaoVariacoes
                                aberto={aberto}
                                quantidade={product.variationCount}
                                onToggle={() => alternarVariacoes(product.productGroupId)}
                                className="text-orange-500"
                              />
                            }
                          />
                        </td>
                        {/*
                          Somente leitura desde 31/08/2026: estoque nasce de
                          lote — a entrada é pela aba Estoque do detalhe, e o
                          acerto pela contagem, em "Corrigir estoque". A célula
                          editável gravava um ajuste herdando o custo do último
                          lote sem avisar.
                        */}
                        <td className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">
                          <div className="flex flex-col">
                            <ProductStockCell
                              stock={product.stock}
                              stockCountedAt={product.stockCountedAt}
                              atMinimumStock={product.atMinimumStock}
                              needsRestock={product.needsRestock}
                              purchaseInTransit={product.purchaseInTransit}
                            />
                            {product.productGroup?.hasVariations && (
                              <BotaoVariacoes
                                aberto={aberto}
                                quantidade={product.variationCount}
                                onToggle={() => alternarVariacoes(product.productGroupId)}
                                className="text-muted-foreground"
                              />
                            )}
                          </div>
                        </td>
                        <td className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">
                          <div className="flex flex-wrap gap-1">
                            {product.tags.map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                                style={{
                                  borderColor: tag.color,
                                  color: tag.color,
                                  backgroundColor: `${tag.color}15`,
                                }}
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="hidden px-3 py-3 lg:table-cell md:px-6 md:py-4">
                          <Badge
                            variant={
                              enumCode(product.status, PRODUCT_STATUS) === PRODUCT_STATUS.Active
                                ? "default"
                                : "outline"
                            }
                          >
                            {statusOptions.find(
                              (option) => option.id === enumCode(product.status, PRODUCT_STATUS),
                            )?.name ?? "—"}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 md:px-6 md:py-4 text-right">
                          <div className="flex items-center justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  aria-label={`Ações de ${product.name}`}
                                  className="h-10 w-10 text-muted-foreground hover:text-foreground lg:h-8 lg:w-8"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48 border-border/50 bg-card">
                                <DropdownMenuItem
                                  onClick={() => onEdit(product)}
                                  className="cursor-pointer gap-2"
                                >
                                  <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                                  Editar
                                </DropdownMenuItem>
                                {onStockCount && canCountStock(product) && (
                                  <DropdownMenuItem
                                    onClick={() => onStockCount(product)}
                                    className="cursor-pointer gap-2"
                                  >
                                    <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                                    Corrigir estoque
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => onViewHistory?.(product)}
                                  className="cursor-pointer gap-2"
                                >
                                  <History className="h-3.5 w-3.5 text-muted-foreground" />
                                  Histórico
                                </DropdownMenuItem>
                                {onPromotion && (
                                  <PromotionDropdownItem
                                    activePromotionId={product.activePromotionId}
                                    onSelect={() => onPromotion(product, product.activePromotionId ?? null)}
                                  />
                                )}
                                {onSpotlight && (
                                  <SpotlightDropdownItems product={product} onSpotlight={onSpotlight} />
                                )}
                                <DropdownMenuItem
                                  onClick={() => setProductToDelete(product)}
                                  className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Excluir
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    </ContextMenuTrigger>
                    <ContextMenuContent className="w-48 border-border/50 bg-card">
                      <ContextMenuItem onClick={() => onEdit(product)} className="cursor-pointer gap-2">
                        <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                        Editar
                      </ContextMenuItem>
                      {onStockCount && canCountStock(product) && (
                        <ContextMenuItem
                          onClick={() => onStockCount(product)}
                          className="cursor-pointer gap-2"
                        >
                          <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                          Corrigir estoque
                        </ContextMenuItem>
                      )}
                      {onViewHistory && (
                        <ContextMenuItem
                          onClick={() => onViewHistory(product)}
                          className="cursor-pointer gap-2"
                        >
                          <History className="h-3.5 w-3.5 text-muted-foreground" />
                          Histórico
                        </ContextMenuItem>
                      )}
                      {onPromotion && (
                        <PromotionContextItem
                          activePromotionId={product.activePromotionId}
                          onSelect={() => onPromotion(product, product.activePromotionId ?? null)}
                        />
                      )}
                      {onSpotlight && <SpotlightContextItems product={product} onSpotlight={onSpotlight} />}
                      <ContextMenuItem
                        onClick={() => setProductToDelete(product)}
                        className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Excluir
                      </ContextMenuItem>
                    </ContextMenuContent>

                    {/* O conteúdo do menu de contexto mora num portal, então a
                        linha das variações entra direto no `tbody`, logo abaixo
                        da linha do grupo — que é onde ela precisa estar. */}
                    {aberto && product.variations.length > 0 && (
                      <ProductTableVariations
                        variations={product.variations}
                        departmentName={product.department?.name || "-"}
                        statusOptions={statusOptions}
                        colSpan={COLUNAS_DA_TABELA}
                      />
                    )}
                  </ContextMenu>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 p-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>Itens por página:</span>
          <Select
            value={String(limit)}
            onValueChange={(value) => {
              setLimit(Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger className="h-8 w-20 bg-background text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
          <span className="ml-2">Total: {productPageTotal}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((current) => current - 1)}
          >
            Anterior
          </Button>
          <span className="px-2 text-xs">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>
      <AlertDialog open={productToDelete !== null} onOpenChange={(open) => !open && setProductToDelete(null)}>
        <AlertDialogContent className="border-border/50 bg-card sm:max-w-[450px]">
          <AlertDialogHeader>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive mb-4">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <AlertDialogTitle className="text-center text-xl">Excluir Produto?</AlertDialogTitle>
            <AlertDialogDescription className="text-center pt-2">
              Você está prestes a excluir o produto{" "}
              <span className="font-bold text-foreground">"{productToDelete?.name}"</span>. Esta ação é
              permanente e não poderá ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse sm:flex-row gap-2 sm:gap-0 mt-6">
            <AlertDialogCancel className="mt-0 sm:mt-0">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (productToDelete) {
                  onDelete(productToDelete);
                  setProductToDelete(null);
                }
              }}
            >
              Sim, excluir produto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
        <DialogContent
          aria-describedby={undefined}
          className="max-w-[600px] border-border/50 bg-black/95 p-0 overflow-hidden shadow-2xl rounded-2xl flex flex-col items-center justify-center gap-0"
        >
          <DialogTitle className="sr-only">Visualizar Imagem</DialogTitle>
          {selectedImage && (
            <div className="relative flex h-full w-full items-center justify-center p-4 sm:p-8">
              {/* No celular a foto cabe na largura da tela; os 500px fixos dentro
                  do respiro de 32px cortavam os dois lados. */}
              <img
                loading="lazy"
                decoding="async"
                src={buildPublicImageUrl(selectedImage.url)}
                alt={selectedImage.name}
                className="h-auto max-h-[80dvh] w-auto max-w-full rounded-lg object-contain shadow-2xl sm:max-h-[500px] sm:max-w-[500px]"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
