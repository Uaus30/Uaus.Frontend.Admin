import { useState } from "react";
import { Loader2 } from "lucide-react";
import { SALE_RETURN_FILTER, useSearchPdvSales } from "@workspace/api-client-react";
import { describeApiError, toDateKey } from "@workspace/core";
import { Button, ChoiceChips, Input } from "@workspace/ui";
import { usePdvScreen } from "@/hooks/use-pdv-screen";
import { useDebouncedValue } from "../hooks/use-debounced-value";
import { SaleHistoryRow, type SaleHistoryHandlers } from "./sale-history-row";

const FILTER_OPTIONS = [
  { value: SALE_RETURN_FILTER.WithReturn, label: "Com troca ou devolução" },
  { value: SALE_RETURN_FILTER.PaidWithStoreCredit, label: "Pagas com vale" },
];

/**
 * A venda de qualquer dia, para atender o cliente que voltou (22/12/2026).
 *
 * O caso mais comum é bipar o produto que ele trouxe: aparecem as vendas em que
 * o código saiu. Sem nada digitado, a lista é a das últimas vendas da loja.
 */
export function SaleSearchPanel(handlers: SaleHistoryHandlers) {
  const desk = usePdvScreen() === "desk";
  const [search, setSearch] = useState("");
  const [day, setDay] = useState("");
  const [returnFilter, setReturnFilter] = useState<number | null>(null);

  const query = useSearchPdvSales(
    {
      search: useDebouncedValue(search.trim()) || undefined,
      startDate: day ? `${day}T00:00:00` : undefined,
      endDate: day ? `${day}T23:59:59` : undefined,
      returnFilter: returnFilter ?? undefined,
    },
    true,
  );
  const sales = query.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          // O leitor termina com Enter: o texto fica selecionado, e o próximo bipe
          // substitui o anterior em vez de emendar nele.
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.select()}
          // Com o descanso de tela por cima, o bipe também chega inteiro aqui
          // (`useIdleScreen`), apesar de o campo já ter o código anterior.
          data-scan-replaces
          placeholder="Bipe o produto, ou digite o nº da venda, cliente ou telefone"
          aria-label="Procurar venda"
          className="h-11"
          autoComplete="off"
          autoFocus={desk}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={day}
            max={toDateKey(new Date())}
            onChange={(event) => setDay(event.target.value)}
            aria-label="Dia da compra"
            className="h-8 w-40 text-xs"
          />
          <ChoiceChips
            label="Filtrar vendas"
            options={FILTER_OPTIONS}
            value={returnFilter}
            onChange={setReturnFilter}
          />
        </div>
      </div>

      {query.isPending ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-primary" />
      ) : query.isError ? (
        <p role="alert" className="py-10 text-center text-sm text-destructive">
          {describeApiError(query.error, "Não foi possível buscar as vendas.")} A busca precisa de internet.
        </p>
      ) : sales.length === 0 ? (
        <p className="py-10 text-center italic text-muted-foreground">Nenhuma venda encontrada.</p>
      ) : (
        <>
          {sales.map((sale) => (
            <SaleHistoryRow key={sale.id} sale={sale} showDate {...handlers} />
          ))}
          {query.hasNextPage && (
            <Button
              variant="outline"
              className="w-full"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "Carregando..." : "Mostrar mais vendas"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
