import {
  AlertCircle,
  Camera as CameraIcon,
  Flame,
  Megaphone,
  Radio,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "wouter";
import { Button, buttonVariants, Card, Spinner } from "@workspace/ui";
import {
  useProductPerformance,
  RANKING_SIZE,
} from "@/features/product-performance/hooks/useProductPerformance";
import { PerformanceFilters } from "@/features/product-performance/components/PerformanceFilters";
import { PerformanceKpis } from "@/features/product-performance/components/PerformanceKpis";
import { PerformanceComparison } from "@/features/product-performance/components/PerformanceComparison";
import { PerformanceSuggestions } from "@/features/product-performance/components/PerformanceSuggestions";
import { PerformanceHelp } from "@/features/product-performance/components/PerformanceHelp";
import { ProductRankingTable } from "@/features/product-performance/components/ProductRankingTable";
import { ACTION_INFO, formatWeight } from "@/features/product-performance/lib/performance";
import { formatInteger, formatIsoDate } from "@/features/supplier-performance/lib/format";

/**
 * BI › Desempenho de Produtos.
 *
 * Três listas e uma pergunta cada. Os melhores respondem "onde não posso deixar
 * faltar, e o que vale repetir na próxima compra"; os piores que venderam, "o que
 * vende mal e precisa de outro preço ou outra exposição"; os parados, "onde o meu
 * dinheiro está preso". O bloco de cima existe para as três serem lidas juntas.
 *
 * Até 04/12/2026 eram duas: os parados entravam nos piores e, com a menor nota,
 * tomavam a lista inteira — os cem piores eram cem produtos sem venda.
 */
/**
 * De onde o número veio: da apuração das 19h ou do cálculo ao vivo.
 *
 * <b>A diferença é mostrada, e não escondida.</b> Os dois caminhos usam o mesmo
 * código do servidor e não podem divergir por implementação — só por IDADE. E
 * idade é informação de quem decide: quem acabou de receber uma entrada de
 * estoque precisa saber que o saldo da tela é o de ontem às 19h antes de mandar
 * queimar alguma coisa.
 */
function OrigemDoNumero({ snapshotAt }: { snapshotAt?: string | null }) {
  if (!snapshotAt) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2.5 py-1 text-xs text-muted-foreground"
        title="Calculado agora, sobre as vendas e o estoque deste instante."
      >
        <Radio className="h-3 w-3" />
        ao vivo
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-border/60 px-2.5 py-1 text-xs text-muted-foreground"
      title="A apuração diária, tirada às 19h — depois que a loja fecha, para o dia não ser medido pela metade. É ela que alimenta o histórico de cada produto."
    >
      <CameraIcon className="h-3 w-3" />
      apurado em {formatIsoDate(snapshotAt)}
    </span>
  );
}

export default function ProductPerformancePage() {
  const tela = useProductPerformance();
  const relatorio = tela.report;

  const recorte = tela.action ? ACTION_INFO[tela.action].rotulo : null;
  const recorteLabel = [recorte, tela.search.trim() && `"${tela.search.trim()}"`].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[27px] font-semibold tracking-tight">Desempenho de Produtos</h1>
          {relatorio && <PerformanceHelp parameters={relatorio.parameters} size={RANKING_SIZE} />}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
            {tela.period.label}
          </span>
          {relatorio && <OrigemDoNumero snapshotAt={relatorio.snapshotAt} />}
          {relatorio && (
            <span className="text-[13px] text-muted-foreground">
              {formatInteger(relatorio.totals.products)} produtos analisados ·{" "}
              {formatInteger(relatorio.totals.soldProducts)} venderam em{" "}
              {formatInteger(relatorio.totals.sales)} vendas
            </span>
          )}
          {/* Do diagnóstico à ação: o sorteio do catálogo usa a mesma leitura
              desta tela (o que mais vende, o que não sai, o que acabou de chegar). */}
          <Link
            href="/marketing/catalogo"
            className={buttonVariants({ variant: "outline", size: "sm", className: "h-7 gap-1.5 text-xs" })}
          >
            <Megaphone className="h-3.5 w-3.5" />
            Gerar catálogo de divulgação
          </Link>
        </div>
      </div>

      <PerformanceFilters
        periodMode={tela.periodMode}
        preset={tela.preset}
        customStart={tela.customStart}
        setCustomStart={tela.setCustomStart}
        customEnd={tela.customEnd}
        setCustomEnd={tela.setCustomEnd}
        onSelectPreset={tela.handleSelectPreset}
        onApplyCustom={tela.handleApplyCustom}
        onClearCustom={tela.handleClearCustom}
        search={tela.search}
        onSearchChange={tela.setSearch}
        isFetching={tela.isFetching}
        onRefresh={() => void tela.refetch()}
      />

      {tela.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Não foi possível carregar o desempenho dos produtos. Verifique a conexão com o servidor e tente
            novamente.
          </span>
        </div>
      )}

      {tela.isLoading && (
        <div className="flex items-center justify-center py-20">
          <Spinner />
        </div>
      )}

      {relatorio && relatorio.totals.products === 0 && !tela.isLoading && (
        <Card className="border-border/60 p-10 text-center text-sm text-muted-foreground">
          Nenhum produto vendeu nem tem saldo em estoque no período escolhido — não há desempenho a comparar.
        </Card>
      )}

      {relatorio && relatorio.totals.products > 0 && (
        <>
          <PerformanceKpis totals={relatorio.totals} />

          <PerformanceComparison comparison={relatorio.comparison} size={RANKING_SIZE} />

          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h2 className="text-[17px] font-semibold">O que fazer com isso</h2>
            <span className="text-[12.5px] text-muted-foreground">
              clique num card para recortar as tabelas
            </span>
            {recorteLabel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={tela.clearFocus}
                className="h-7 gap-1 text-xs text-muted-foreground"
              >
                <X className="h-3 w-3" />
                Limpar recorte
              </Button>
            )}
          </div>

          <PerformanceSuggestions
            suggestions={relatorio.suggestions}
            selected={tela.action}
            onSelect={tela.toggleAction}
          />

          <ProductRankingTable
            title={`Os ${RANKING_SIZE} melhores`}
            description="da maior nota para a menor — não deixe faltar, e repita o perfil na próxima compra. Clique num cabeçalho para reordenar"
            icon={Sparkles}
            variant="best"
            products={tela.best}
            total={relatorio.best.length}
            fullSize={relatorio.listSizes.best}
            parameters={relatorio.parameters}
            focusLabel={recorteLabel || null}
            emptyMessage="Nenhum produto deste recorte entrou no ranking dos melhores."
            onExport={() => void tela.exportList("Best")}
            exporting={tela.exporting === "Best"}
          />

          <ProductRankingTable
            title={`Os ${RANKING_SIZE} piores que venderam`}
            description="da menor nota para a maior, só entre quem vendeu no período — vende pouco, com margem baixa ou de vez em quando. Clique num cabeçalho para reordenar"
            icon={Flame}
            variant="worst"
            products={tela.worst}
            total={relatorio.worst.length}
            fullSize={relatorio.listSizes.worst}
            parameters={relatorio.parameters}
            focusLabel={recorteLabel || null}
            emptyMessage="Nenhum produto deste recorte entrou no ranking dos piores."
            onExport={() => void tela.exportList("Worst")}
            exporting={tela.exporting === "Worst"}
          />

          <ProductRankingTable
            title={`Parados — os ${RANKING_SIZE} que mais prendem dinheiro`}
            description="saldo em casa e nenhuma venda no período, do maior custo na prateleira para o menor. Clique num cabeçalho para reordenar"
            icon={XCircle}
            variant="stalled"
            products={tela.stalled}
            total={relatorio.stalled.length}
            fullSize={relatorio.listSizes.stalled}
            parameters={relatorio.parameters}
            focusLabel={recorteLabel || null}
            emptyMessage="Nenhum produto parado neste recorte."
            onExport={() => void tela.exportList("Stalled")}
            exporting={tela.exporting === "Stalled"}
          />

          <p className="mt-2 border-t border-dashed border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground/80">Como a nota é calculada</strong> — ela mede{" "}
            <strong className="text-foreground/80">só a venda</strong>, numa média ponderada de três
            componentes de 0 a 100: <strong className="text-foreground/80">margem</strong> (
            {formatWeight(relatorio.parameters.marginWeight)}, contra os{" "}
            {Math.round(relatorio.parameters.storeMargin)}% da loja) ·{" "}
            <strong className="text-foreground/80">resultado</strong> (
            {formatWeight(relatorio.parameters.resultWeight)}, o lucro contra o lucro médio por produto que
            vendeu) · <strong className="text-foreground/80">constância</strong> (
            {formatWeight(relatorio.parameters.consistencyWeight)}, em quantas semanas do período o produto
            vendeu). O estoque não entra: produto que esgotou não ganha nota por isso, e{" "}
            <strong className="text-foreground/80">quem não vendeu tira zero</strong> e vai para a lista dos
            parados, ordenada pelo dinheiro preso.{" "}
            <strong className="text-foreground/80">Capital em risco</strong> é o custo na prateleira ponderado
            pela nota de venda, mais o prejuízo já realizado: ele responde "quanto", depois que a ordem já
            respondeu "quem".
          </p>
        </>
      )}
    </div>
  );
}
