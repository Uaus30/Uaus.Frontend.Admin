import { useEffect } from "react";
import { Calendar, ExternalLink, Eye, Package, Plus, Receipt } from "lucide-react";
import { Badge, Button } from "@workspace/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";
import { Spinner } from "@workspace/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui";
import { formatCurrency, formatPercentage, formatQuantity, marginBand, marginPercent } from "@workspace/core";
import { marginToneClass } from "@/lib/margin-tone";
import { PURCHASE_ENTRY_TYPE, enumCode } from "@workspace/api-client-react";
import { useProductStockEntries } from "@/features/stock-entries/hooks/useProductStockEntries";
import { useEntryCostCorrection } from "@/features/stock-entries/hooks/useEntryCostCorrection";
import { StockEntryDetailsModal } from "@/features/stock-entries/components/StockEntryDetailsModal";
import { SimpleStockEntryModal } from "@/features/stock-entries/components/SimpleStockEntryModal";
import type { StockEntryPrefill } from "@/features/stock-entries/types";
import type { FreshProduct } from "../../lib/serverPrice";
import { purchaseDetailPathname } from "@/features/purchases/purchases-route";
import { ProductStockCountButton } from "./ProductStockCountButton";

/** Uma variação já gravada, para o seletor de qual SKU a aba está mostrando. */
export type StockTabProductOption = {
  id: number;
  /**
   * Só a CONFIGURAÇÃO da variação — "G, SLIP" —, sem o nome do produto, que já
   * está no título da tela. Montada por `opcoesDeVariacao`.
   */
  label: string;
};

type ProductStockTabProps = {
  /** Produto cujas entradas a aba lista. `null` enquanto o cadastro não foi salvo. */
  productId: number | null;
  productName: string;
  barcode: string | null;
  /** Variações gravadas do grupo. Vazio em produto simples — o seletor não aparece. */
  variationOptions: StockTabProductOption[];
  /**
   * O saldo de cada variação gravada, para o TOTAL do produto (15/10/2026) — o
   * número que o controle de estoque pelo grupo julga. Vazio em produto simples.
   */
  variationStocks?: Array<{ id: number; stock: number }>;
  /**
   * Avisa o saldo e o preço frescos do produto aberto — os da leitura que uma
   * entrada lançada aqui invalida —, para a tela guardar no formulário: o total
   * não volta ao número velho quando se troca de variação, e o Salvar seguinte
   * não desfaz o preço que a entrada pôs.
   */
  onFreshProduct?: (fresh: FreshProduct) => void;
  onSelectProduct: (productId: number) => void;
  /** Entrada pré-preenchida por uma compra de produto novo. A modal abre sozinha com ela. */
  entryPrefill?: StockEntryPrefill | null;
  /** Chamado com o id da entrada gravada — fecha a compra que originou o cadastro. */
  onEntrySaved?: (entryId: number) => void;
  /** Abre o "Corrigir estoque" sozinho na montagem — o atalho do PDV (`?corrigir=1`). */
  autoOpenStockCount?: boolean;
  /** Avisa que a abertura automática aconteceu, para ela não se repetir. */
  onAutoOpenedStockCount?: () => void;
};

/**
 * Aba **Estoque**: o que já entrou deste produto e o botão de lançar mais.
 *
 * As entradas vêm ordenadas da mais recente para a mais antiga — a ordenação é
 * do backend (data de entrada decrescente e, no empate, id decrescente), não da
 * tela. Uma nota retroativa NÃO vai para o topo: ela cai no dia que o operador
 * escolheu, que é a ordenação funcionando, não um defeito.
 *
 * O valor da linha é o total da NOTA inteira, e não o deste produto: a listagem
 * de notas não quebra por item. Quem quer a quantidade e o custo deste produto
 * abre os detalhes pelo olho.
 */
export function ProductStockTab({
  productId,
  productName,
  barcode,
  variationOptions,
  variationStocks = [],
  onFreshProduct,
  onSelectProduct,
  entryPrefill = null,
  onEntrySaved,
  autoOpenStockCount = false,
  onAutoOpenedStockCount,
}: ProductStockTabProps) {
  const stock = useProductStockEntries(productId, { prefill: entryPrefill, onEntrySaved });
  // O custo da última entrada se corrige no espelho da nota (decisão do dono, 23/09/2026).
  const custo = useEntryCostCorrection();
  const entries = stock.entriesData?.data ?? [];
  /**
   * Preço de venda vigente — a base da margem de cada entrada.
   *
   * A margem da linha responde "se eu vender pelo preço de HOJE, quanto sobra
   * do que paguei naquela compra?". É o que deixa comparar duas entradas do
   * mesmo produto: mesmo preço, custos diferentes. Usar o preço da época
   * exigiria um histórico de preço que não existe.
   */
  const precoAtual = stock.product?.price ?? null;
  const saldoFresco = stock.product?.stock;

  useEffect(() => {
    if (productId === null || saldoFresco === undefined || precoAtual === null) return;
    onFreshProduct?.({ id: productId, stock: saldoFresco, price: precoAtual });
  }, [productId, saldoFresco, precoAtual, onFreshProduct]);

  // O total do produto: a variação aberta vem da leitura fresca (uma entrada
  // lançada aqui já conta); as outras, do rascunho, que recebe o saldo fresco
  // de cada uma que já passou por aqui (`onFreshProduct`).
  const totalDoProduto =
    variationStocks.length > 1
      ? variationStocks.reduce(
          (soma, variacao) =>
            soma + (variacao.id === productId && saldoFresco !== undefined ? saldoFresco : variacao.stock),
          0,
        )
      : null;

  if (productId === null) {
    return (
      <div className="rounded-2xl border border-dashed border-border/50 bg-background/40 p-10 text-center">
        <Package className="mx-auto mb-3 h-12 w-12 text-muted-foreground opacity-20" />
        <p className="text-sm font-medium text-foreground">Salve o produto para movimentar o estoque</p>
        <p className="mt-1 text-xs text-muted-foreground">
          A entrada de mercadoria precisa de um produto já cadastrado para lançar o lote.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border/50 bg-background/40 p-3 sm:p-5">
      {entryPrefill && (
        <p
          data-testid="purchase-prefill-banner"
          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300"
        >
          Recebimento da compra: {formatQuantity(entryPrefill.quantity)} un. a{" "}
          {formatCurrency(entryPrefill.unitCost)} cada. A entrada abre preenchida — confira e salve para
          lançar a compra.
        </p>
      )}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Entradas deste produto
          </h2>
          <p className="text-xs text-muted-foreground">
            Estoque atual:{" "}
            <span className="font-semibold text-foreground">
              {stock.product ? formatQuantity(stock.product.stock) : "—"}
            </span>
            {precoAtual !== null && (
              <>
                {" · "}Preço de venda:{" "}
                <span className="font-semibold text-foreground">{formatCurrency(precoAtual)}</span>
              </>
            )}
          </p>
          {totalDoProduto !== null && (
            <p className="text-xs text-muted-foreground" data-testid="total-do-produto">
              Total do produto:{" "}
              <span className="font-semibold text-foreground">{formatQuantity(totalDoProduto)}</span> un.
              somando as {variationStocks.length} variações
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {variationOptions.length > 0 && (
            /*
              O seletor ganhou rótulo em 12/09/2026: sem ele, a opção escolhida
              aparecia sozinha entre dois botões e parecia o nome do produto —
              que era o que ela mostrava, repetido em todas as opções. Hoje a
              opção traz só a configuração, e quem diz o que aquilo é, é o
              rótulo.
            */
            <div className="space-y-1.5">
              <label
                htmlFor="select-variacao-estoque"
                // `w-fit`: de ponta a ponta, o clique no vazio ao lado do texto
                // abria a lista (o mesmo defeito do "Pago com" da compra).
                className="block w-fit text-xs font-medium text-muted-foreground"
              >
                Variação selecionada:
              </label>
              <Select
                value={String(productId)}
                // Só id de verdade sobe. O Radix avisa a mudança com string VAZIA
                // quando o `value` aponta para um item que ainda não existe na
                // lista — e `Number("")` é 0, que apagaria a escolha de quem abriu
                // a aba já sabendo a variação (o recebimento de uma compra).
                onValueChange={(value) => {
                  const id = Number(value);
                  if (Number.isInteger(id) && id > 0) onSelectProduct(id);
                }}
              >
                <SelectTrigger id="select-variacao-estoque" className="h-9 w-full sm:w-[260px]">
                  <SelectValue placeholder="Selecione a variação" />
                </SelectTrigger>
                <SelectContent>
                  {variationOptions.map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/*
            A contagem física saiu daqui em 23/09/2026 e VOLTOU em 20/10/2026
            como "Corrigir estoque" (fase 3 do plano de 14/10/2026). Fica
            liberada com a conferência aberta: é a ferramenta dela.
          */}
          <ProductStockCountButton
            productId={productId}
            productName={productName}
            barcode={barcode}
            suppliers={stock.suppliers}
            autoOpen={autoOpenStockCount}
            onAutoOpened={onAutoOpenedStockCount}
          />
          {/*
            Desabilitado até o produto chegar: abrir antes preencheria custo e
            preço com 0 — e o preço lançado passa a valer no cadastro.
          */}
          <Button
            type="button"
            onClick={stock.openNewEntry}
            disabled={!stock.product}
            className="gap-2 bg-primary text-primary-foreground hover-elevate"
          >
            <Plus className="h-4 w-4" /> Registrar Entrada
          </Button>
        </div>
      </div>

      {stock.isLoadingEntries ? (
        <div className="flex items-center justify-center py-10">
          <Spinner />
        </div>
      ) : entries.length === 0 ? (
        <div className="py-10 text-center text-muted-foreground">
          <Receipt className="mx-auto mb-3 h-12 w-12 opacity-20" />
          <p>Nenhuma entrada de estoque para este produto.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/40">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="px-4 py-3">Data de Entrada</TableHead>
                <TableHead className="hidden px-4 py-3 lg:table-cell">Nº da Nota</TableHead>
                <TableHead className="hidden px-4 py-3 lg:table-cell">Fornecedor</TableHead>
                <TableHead className="hidden px-4 py-3 text-right lg:table-cell">Qtd. × custo</TableHead>
                <TableHead
                  className="hidden px-4 py-3 text-right lg:table-cell"
                  title="Margem que o custo desta entrada dá no preço de venda atual"
                >
                  Margem
                </TableHead>
                <TableHead className="hidden px-4 py-3 text-right lg:table-cell">Total da Nota</TableHead>
                <TableHead className="w-14 px-2 py-3 text-right lg:w-24 lg:px-4">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => {
                const supplier = stock.suppliers.find((s) => s.id === entry.supplierId);
                // `== null` porque a API omite nulos: nota antiga multi-item não
                // tem custo unitário deste produto, e a coluna mostra "—".
                const custoUnitario = entry.productUnitCost ?? null;
                const margem =
                  custoUnitario !== null && precoAtual !== null
                    ? marginPercent(custoUnitario, precoAtual)
                    : null;
                return (
                  <TableRow key={entry.id} className="transition-colors hover:bg-muted/10">
                    <TableCell className="px-3 py-3 text-sm lg:px-4">
                      <span className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {stock.formatShortDate(entry.entryDate)}
                      </span>
                      {/* A compra que trouxe a mercadoria, a um clique (19/12/2026):
                          antes só dentro do olho. Nova aba pelo mesmo motivo do
                          espelho da nota: aqui se está dentro do formulário do
                          produto, e sair dele perderia o que não foi salvo. */}
                      {entry.purchaseId != null && (
                        <a
                          href={purchaseDetailPathname(entry.purchaseId)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Abrir a compra #${entry.purchaseId}, que lançou esta entrada, em nova aba`}
                          title="Abrir a compra que lançou esta entrada"
                          className="mt-1 inline-flex items-center gap-1 py-0.5 text-xs font-medium text-primary hover:underline"
                        >
                          Compra #{entry.purchaseId}
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      )}
                      {/* Celular e tablet: as colunas somem (convenção "esconder
                          coluna, nunca rolar") e o essencial vem aqui. Eram sete
                          colunas, ~750px, e o olho — o único caminho para o
                          detalhe da entrada — ficava fora da tela. */}
                      <div className="mt-1 space-y-0.5 text-xs text-muted-foreground lg:hidden">
                        <p className="break-words">
                          {enumCode(entry.type, PURCHASE_ENTRY_TYPE) === PURCHASE_ENTRY_TYPE.ManualAdjustment
                            ? "Ajuste manual"
                            : supplier?.name || "Fornecedor não informado"}
                          {entry.invoiceNumber ? ` · Nota ${entry.invoiceNumber}` : ""}
                        </p>
                        <p>
                          {custoUnitario !== null && (
                            <>
                              {formatQuantity(entry.productQuantity ?? 0)} ×{" "}
                              {stock.formatCurrency(custoUnitario)}
                              {" · "}
                            </>
                          )}
                          {margem !== null && (
                            <span className={`font-semibold ${marginToneClass(marginBand(margem))}`}>
                              {formatPercentage(margem)}
                              {" · "}
                            </span>
                          )}
                          <span className="font-semibold text-emerald-500">
                            {stock.formatCurrency(entry.total)}
                          </span>
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden px-4 py-3 font-mono text-sm lg:table-cell">
                      {enumCode(entry.type, PURCHASE_ENTRY_TYPE) === PURCHASE_ENTRY_TYPE.ManualAdjustment ? (
                        <Badge variant="outline" className="font-sans font-normal">
                          Ajuste manual
                        </Badge>
                      ) : (
                        entry.invoiceNumber || "-"
                      )}
                    </TableCell>
                    <TableCell className="hidden px-4 py-3 text-sm font-medium lg:table-cell">
                      {supplier?.name || "Não informado"}
                    </TableCell>
                    <TableCell className="hidden px-4 py-3 text-right font-mono text-sm lg:table-cell">
                      {custoUnitario === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <>
                          {formatQuantity(entry.productQuantity ?? 0)} ×{" "}
                          <span className="font-semibold">{stock.formatCurrency(custoUnitario)}</span>
                        </>
                      )}
                    </TableCell>
                    <TableCell
                      className={`hidden px-4 py-3 text-right text-sm font-semibold lg:table-cell ${marginToneClass(marginBand(margem))}`}
                    >
                      {margem === null ? "—" : formatPercentage(margem)}
                    </TableCell>
                    <TableCell className="hidden px-4 py-3 text-right text-sm font-semibold text-emerald-500 lg:table-cell">
                      {stock.formatCurrency(entry.total)}
                    </TableCell>
                    <TableCell className="px-2 py-3 text-right lg:px-4">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Ver detalhes da entrada ${entry.id}`}
                        className="h-10 w-10 text-muted-foreground hover:text-foreground lg:h-8 lg:w-8"
                        onClick={() => stock.openDetails(entry.id)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {stock.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={stock.page === 1}
            onClick={() => stock.setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <span className="text-xs text-muted-foreground">
            Página {stock.page} de {stock.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={stock.page === stock.totalPages}
            onClick={() => stock.setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      )}

      <StockEntryDetailsModal
        open={stock.detailsModalOpen}
        onOpenChange={stock.setDetailsModalOpen}
        selectedEntryId={stock.selectedEntryId}
        entryDetails={stock.entryDetails}
        isLoadingDetails={stock.isLoadingDetails}
        formatCurrency={stock.formatCurrency}
        formatShortDate={stock.formatShortDate}
        onDelete={stock.deleteEntry}
        onCorrectUnitCost={custo.correctUnitCost}
        isCorrectingCost={custo.isCorrectingCost}
      />

      <SimpleStockEntryModal
        open={stock.newEntryModalOpen}
        onOpenChange={stock.setNewEntryModalOpen}
        productName={productName}
        barcode={barcode}
        currentStock={stock.product?.stock ?? null}
        suppliers={stock.suppliers}
        form={stock.form}
        onChange={stock.updateForm}
        isSaving={stock.isSavingEntry}
        onSubmit={stock.handleSaveEntry}
        aboveCoreLineOpen={stock.aboveCoreLineOpen}
        onConfirmAboveCoreLine={stock.confirmAboveCoreLine}
        onCancelAboveCoreLine={stock.cancelAboveCoreLine}
        paidCheck={stock.paidCheck}
        onSplitPaid={stock.splitPaidTotal}
        paidMismatchOpen={stock.paidMismatchOpen}
        onConfirmPaidMismatch={stock.confirmPaidMismatch}
        onCancelPaidMismatch={stock.cancelPaidMismatch}
      />
    </div>
  );
}
