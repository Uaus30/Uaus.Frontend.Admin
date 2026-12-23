import { useState } from "react";
import { Loader2 } from "lucide-react";
import { enumCode, STORE_CREDIT_STATUS, useGetStoreCredits } from "@workspace/api-client-react";
import {
  describeApiError,
  describeStoreCreditOutcome,
  formatCurrency,
  formatShortDate,
} from "@workspace/core";
import { Button, ChoiceChips, cn, Input } from "@workspace/ui";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useDebouncedValue } from "../hooks/use-debounced-value";
import { StoreCreditActions } from "./store-credit-actions";

const LIST_SIZE = 30;

const STATUS_OPTIONS = [
  { value: STORE_CREDIT_STATUS.Open, label: "Em aberto" },
  { value: STORE_CREDIT_STATUS.Redeemed, label: "Usados" },
  { value: STORE_CREDIT_STATUS.Refunded, label: "Devolvidos em dinheiro" },
  { value: STORE_CREDIT_STATUS.Cancelled, label: "Cancelados" },
];

/** Os vales-troca e o que aconteceu com cada um, na consulta do balcão. */
export function StoreCreditPanel({ onUseNow }: { onUseNow: () => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<number | null>(null);
  const applyStoreCredit = usePdvStore((state) => state.applyStoreCredit);
  const applied = usePdvStore((state) => state.storeCredits);
  const editing = usePdvStore((state) => state.editingSaleId !== null);

  const { data, error, isPending } = useGetStoreCredits({
    search: useDebouncedValue(search.trim()) || undefined,
    status: status ?? undefined,
    limit: LIST_SIZE,
  });
  const credits = data?.data ?? [];

  return (
    <div className="space-y-3">
      <Input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Código do vale, nº da venda, cliente ou telefone"
        aria-label="Procurar vale-troca"
        className="h-11"
        autoComplete="off"
      />
      <ChoiceChips label="Situação do vale" options={STATUS_OPTIONS} value={status} onChange={setStatus} />

      {isPending ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-primary" />
      ) : error ? (
        <p role="alert" className="py-10 text-center text-sm text-destructive">
          {describeApiError(error, "Não foi possível buscar os vales.")} A consulta precisa de internet.
        </p>
      ) : credits.length === 0 ? (
        <p className="py-10 text-center italic text-muted-foreground">Nenhum vale encontrado.</p>
      ) : (
        <ul className="space-y-2">
          {credits.map((credit) => {
            const open = enumCode(credit.status, STORE_CREDIT_STATUS) === STORE_CREDIT_STATUS.Open;
            const inCart = applied.some((current) => current.code === credit.code);
            const outcome = describeStoreCreditOutcome(credit);
            return (
              <li
                key={credit.id}
                className="space-y-2 rounded-xl border border-border/40 bg-background/50 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p>
                      <span className="font-mono text-base font-bold">{credit.code}</span>{" "}
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          open
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {credit.statusName}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatShortDate(credit.issuedAt)} · venda #{credit.saleId}
                      {credit.customerName && ` · ${credit.customerName}`}
                    </p>
                    {outcome && <p className="break-words text-xs text-muted-foreground">{outcome}</p>}
                  </div>
                  <p className="shrink-0 font-mono text-lg font-bold">{formatCurrency(credit.amount)}</p>
                </div>
                {open && (
                  <div className="flex flex-wrap justify-end gap-2">
                    <StoreCreditActions
                      code={credit.code}
                      amount={credit.amount}
                      saleId={credit.saleId}
                      issuedAt={credit.issuedAt}
                      customerName={credit.customerName}
                    />
                    <Button
                      type="button"
                      className="font-bold"
                      disabled={inCart || editing}
                      onClick={() => {
                        applyStoreCredit({ code: credit.code, amount: credit.amount });
                        onUseNow();
                      }}
                    >
                      {inCart ? "Já na venda" : "Usar agora"}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
          {(data?.total ?? 0) > credits.length && (
            <li className="pt-1 text-center text-xs text-muted-foreground">
              Mostrando os {credits.length} mais recentes de {data?.total}. Procure pelo código ou pelo
              cliente.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
