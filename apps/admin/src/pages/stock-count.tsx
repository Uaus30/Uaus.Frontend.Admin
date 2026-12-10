import { usePageTitle } from "@workspace/ui";
import { useStockCountSession } from "@/features/stock-count/hooks/useStockCountSession";
import { useStockCountCard } from "@/features/stock-count/hooks/useStockCountCard";
import { StockCountProgress } from "@/features/stock-count/components/StockCountProgress";
import { StockCountToolbar } from "@/features/stock-count/components/StockCountToolbar";
import { StockCountCard } from "@/features/stock-count/components/StockCountCard";
import { QueueDone, UpNextList } from "@/features/stock-count/components/UpNextList";

/**
 * Estoque › Conferência (10/12/2026): contar o estoque aos poucos, um produto
 * por vez, pelo celular, sem travar o estoque nem o balcão. Regras em
 * `features/stock-count/README.md`.
 */
export default function StockCountPage() {
  usePageTitle("Conferência de estoque");
  const session = useStockCountSession();
  const card = useStockCountCard(session.currentGroupId, session.onCounted);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground sm:text-3xl">
          Conferência de estoque
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Um produto por vez, com a loja vendendo. Primeiro as anomalias, depois o que nunca foi contado.
        </p>
      </div>

      <StockCountProgress summary={session.summary} />

      <StockCountToolbar
        departments={session.departments}
        departmentId={session.departmentId}
        onDepartmentChange={session.setDepartmentId}
        searchTerm={session.searchTerm}
        onSearchChange={session.setSearchTerm}
        searchResults={session.searchResults}
        isSearching={session.isSearching}
        onPick={session.pick}
        scannerOpen={session.scannerOpen}
        onScannerOpenChange={session.setScannerOpen}
        onScan={session.onScan}
      />

      {session.queueFailed && session.currentGroupId === null ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          Não foi possível carregar a fila.{" "}
          <button type="button" className="font-medium underline" onClick={session.reloadQueue}>
            Tentar de novo
          </button>
        </div>
      ) : session.currentGroupId === null && !session.isLoadingQueue ? (
        <QueueDone filtered={session.departmentId !== null} onShowAll={() => session.setDepartmentId(null)} />
      ) : (
        <StockCountCard
          // Remonta a cada produto: o foco e os campos voltam ao começo (o rascunho é zerado no hook).
          key={session.currentGroupId ?? 0}
          card={card}
          reason={session.currentReason}
          band={session.currentBand}
          isPinned={session.isPinned}
          onSkip={session.skip}
        />
      )}

      <UpNextList
        items={session.upNext}
        pendingCount={session.pendingCount}
        skippedCount={session.skippedCount}
        onClearSkipped={session.clearSkipped}
        onPick={session.pick}
      />
    </div>
  );
}
