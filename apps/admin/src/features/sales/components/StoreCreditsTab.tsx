import React from "react";
import { Loader2, Search } from "lucide-react";
import {
  enumCode,
  STORE_CREDIT_STATUS,
  useGetStoreCredits,
  useGetStoreCreditSummary,
} from "@workspace/api-client-react";
import { describeApiError, describeStoreCreditOutcome, formatCurrency, formatDate } from "@workspace/core";
import { ClearableInput } from "@workspace/ui";
import {
  Badge,
  Button,
  cn,
  DateRangePicker,
  formatDateInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TablePagination,
  useDebounce,
  type DateRange,
} from "@workspace/ui";
import { usePageInRange, useScreenState } from "@/hooks/use-screen-state";

const PAGE_SIZE = 15;

/** Ordem do ciclo de vida, e não alfabética: é a pergunta de quem abre a lista. */
const STATUS_OPTIONS = [
  { value: "all", label: "Todas as situações" },
  { value: String(STORE_CREDIT_STATUS.Open), label: "Em aberto" },
  { value: String(STORE_CREDIT_STATUS.Redeemed), label: "Usados em compra" },
  { value: String(STORE_CREDIT_STATUS.Refunded), label: "Devolvidos em dinheiro" },
  { value: String(STORE_CREDIT_STATUS.Cancelled), label: "Cancelados" },
];

/** Os vales-troca emitidos, onde cada um foi usado e quanto a loja ainda deve. */
export function StoreCreditsTab({ onViewSale }: { onViewSale: (saleId: number) => void }) {
  const [page, setPage] = useScreenState("sales.credits.page", 1);
  const [search, setSearch] = useScreenState("sales.credits.search", "");
  const [status, setStatus] = useScreenState("sales.credits.status", "all");
  const [period, setPeriod] = useScreenState<DateRange>("sales.credits.period", {
    from: undefined,
    to: undefined,
  });

  const startDate = formatDateInput(period.from);
  const endDate = formatDateInput(period.to);
  const { data, error, isPending } = useGetStoreCredits({
    search: useDebounce(search.trim(), 300) || undefined,
    status: status === "all" ? undefined : Number(status),
    startDate: startDate || undefined,
    endDate: endDate ? `${endDate}T23:59:59` : undefined,
    page,
    limit: PAGE_SIZE,
  });
  usePageInRange(page, setPage, data?.totalPages);
  const { data: summary } = useGetStoreCreditSummary();
  const credits = data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryCard
          label="Vales em aberto"
          value={summary ? formatCurrency(summary.openAmount) : "—"}
          hint={summary ? `${summary.openCount} vale(s) que o cliente ainda pode usar` : ""}
        />
        <SummaryCard
          label="Devolvido em dinheiro"
          value={summary ? formatCurrency(summary.refundedLast30Days) : "—"}
          hint="Nos últimos 30 dias"
        />
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-border/50 bg-card p-3 shadow-sm sm:p-4">
        <div className="relative w-full sm:min-w-[260px] sm:flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <ClearableInput
            aria-label="Buscar vale"
            placeholder="Código do vale, nº da venda, cliente ou telefone"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="bg-background pl-9"
            onClear={() => {
              setSearch("");
              setPage(1);
            }}
          />
        </div>
        <div className="w-full sm:w-64">
          <DateRangePicker
            value={period}
            onChange={(range) => {
              setPeriod(range);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Situação do vale" className="w-full bg-background sm:w-[210px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-lg shadow-black/5">
        {isPending ? (
          <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-primary" />
        ) : error ? (
          <p role="alert" className="py-12 text-center text-sm text-destructive">
            {describeApiError(error, "Não foi possível carregar os vales.")}
          </p>
        ) : credits.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">Nenhum vale-troca encontrado.</p>
        ) : (
          <ul className="divide-y divide-border/50">
            {credits.map((credit) => {
              const open = enumCode(credit.status, STORE_CREDIT_STATUS) === STORE_CREDIT_STATUS.Open;
              const outcome = describeStoreCreditOutcome(credit);
              return (
                <li
                  key={credit.id}
                  className="flex items-start justify-between gap-3 px-3 py-3 text-sm lg:px-6"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold">{credit.code}</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-normal",
                          open && "border-emerald-500/50 text-emerald-700 dark:text-emerald-400",
                        )}
                      >
                        {credit.statusName}
                      </Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Emitido em {formatDate(credit.issuedAt)}
                      {credit.issuedByUserName && ` por ${credit.issuedByUserName}`}
                      {credit.customerName && ` · ${credit.customerName}`}
                    </p>
                    {outcome && <p className="break-words text-xs">{outcome}</p>}
                    <p className="flex flex-wrap gap-x-3">
                      <SaleLink label="Compra de origem" saleId={credit.saleId} onViewSale={onViewSale} />
                      {credit.redeemedSaleId && (
                        <SaleLink
                          label="Usado na venda"
                          saleId={credit.redeemedSaleId}
                          onViewSale={onViewSale}
                        />
                      )}
                    </p>
                  </div>
                  <p className="shrink-0 text-base font-semibold tabular-nums">
                    {formatCurrency(credit.amount)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
        <TablePagination
          className="border-t border-border/50 p-4"
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.total ?? 0}
          onPageChange={setPage}
          itemLabel={{ singular: "vale", plural: "vales" }}
        />
      </div>
    </div>
  );
}

function SaleLink({
  label,
  saleId,
  onViewSale,
}: {
  label: string;
  saleId: number;
  onViewSale: (saleId: number) => void;
}) {
  return (
    <Button variant="link" className="h-auto p-0 text-xs" onClick={() => onViewSale(saleId)}>
      {label} #{saleId.toString().padStart(4, "0")}
    </Button>
  );
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
