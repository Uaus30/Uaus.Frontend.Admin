import { RefreshCw, Search } from "lucide-react";
import { ClearableInput } from "@workspace/ui";
import { Button, Card, Label, Switch, cn } from "@workspace/ui";
import type { ProductAnomalyTypeName } from "@workspace/api-client-react";
import { BI_TONE_PILL } from "@/lib/bi-tone";
import { ANOMALY_ORDER, IDLE_MIN_STOCK, anomalyMeta } from "../lib/anomalies";

type AnomalyFiltersProps = {
  counts: Map<ProductAnomalyTypeName, number>;
  /** Cadastros na lista inteira, para a pastilha "Todas". */
  total: number;
  type: ProductAnomalyTypeName | null;
  onToggleType: (value: ProductAnomalyTypeName) => void;
  onClearType: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  isFetching: boolean;
  onRefresh: () => void;
  /** Esconde "Nunca vendeu" e "Parou de vender" em cadastro com uma unidade só no total. */
  ignoreSingleUnits: boolean;
  onIgnoreSingleUnitsChange: (value: boolean) => void;
};

/**
 * Pastilhas por tipo (com a contagem de cadastros), busca e o botão de
 * recarregar.
 *
 * Só aparece pastilha de tipo que tem ocorrência: pastilha de zero é convite a
 * clicar para ver lista vazia. A exceção é a pastilha ATIVA: corrigido o último
 * cadastro do tipo e recarregada a lista, ela continua na tela (com zero) para o
 * filtro poder ser desligado — sumir com ela deixaria a lista vazia sem nenhuma
 * pastilha acesa que explicasse por quê. A ordem é a da prioridade — o que perde
 * dinheiro primeiro.
 */
export function AnomalyFilters({
  counts,
  total,
  type,
  onToggleType,
  onClearType,
  search,
  onSearchChange,
  isFetching,
  onRefresh,
  ignoreSingleUnits,
  onIgnoreSingleUnitsChange,
}: AnomalyFiltersProps) {
  const tipos = ANOMALY_ORDER.filter((valor) => (counts.get(valor) ?? 0) > 0 || valor === type);

  return (
    <Card className="flex flex-col gap-3 border-border/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* Linha própria no celular: dividindo a linha com o interruptor e o
            botão, a busca ficava com 15 a 45px de largura (06/10/2026). */}
        <div className="relative w-full min-w-0 sm:w-auto sm:max-w-72 sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <ClearableInput
            value={search}
            onChange={(evento) => onSearchChange(evento.target.value)}
            placeholder="Buscar produto, categoria ou código"
            aria-label="Buscar produto, categoria ou código"
            className="h-10 pl-8 text-[13px]"
            onClear={() => onSearchChange("")}
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="anomalies-ignore-single-units"
            checked={ignoreSingleUnits}
            onCheckedChange={onIgnoreSingleUnitsChange}
          />
          <Label
            htmlFor="anomalies-ignore-single-units"
            className="text-[12px] font-normal text-muted-foreground"
            title="Nas etiquetas de produto parado: livro de título único e peça única não são anomalia."
          >
            Ignorar parado com saldo menor que {IDLE_MIN_STOCK}
          </Label>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={onRefresh}
          aria-label="Recarregar as anomalias"
          title="Recarregar as anomalias"
          className="ml-auto h-10 w-10 bg-background"
        >
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </div>

      {tipos.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onClearType}
            aria-pressed={type === null}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors sm:py-1",
              type === null
                ? "border-foreground/30 bg-foreground/10 text-foreground"
                : BI_TONE_PILL.neutro + " hover:bg-muted/60",
            )}
          >
            Todas
            <span className="text-muted-foreground">{total}</span>
          </button>

          {tipos.map((valor) => {
            const meta = anomalyMeta(valor);
            const Icon = meta.icon;
            const ativo = type === valor;

            return (
              <button
                key={valor}
                type="button"
                onClick={() => onToggleType(valor)}
                aria-pressed={ativo}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors sm:py-1",
                  ativo ? "border-foreground/30 bg-foreground/10 text-foreground" : BI_TONE_PILL[meta.tone],
                )}
              >
                <Icon className="h-3 w-3" />
                {meta.label}
                <span className="opacity-70">{counts.get(valor) ?? 0}</span>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
