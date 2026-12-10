import { Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { ChartCard } from "@/features/dashboard/components/chart-primitives";
import { describeStockDays, formatPercent1 } from "../lib/dashboard-format";
import type { InventoryDashboardAgeBandDto, InventoryDashboardDepartmentDto } from "../types";

/** Uma linha com barra de participação: o comprimento é a parte do custo do estoque. */
function ShareRow({
  label,
  value,
  share,
  detail,
  muted,
}: {
  label: string;
  value: number;
  share: number;
  detail?: string;
  muted?: boolean;
}) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 break-words font-medium">{label}</span>
        <span className="shrink-0 tabular-nums">
          {formatCurrency(value)}{" "}
          <span className="text-xs text-muted-foreground">· {formatPercent1(share)}</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div
          className={`h-full rounded-full ${muted ? "bg-muted-foreground/50" : "bg-primary"}`}
          style={{ width: `${share > 0 ? Math.max(1, Math.min(100, share)) : 0}%` }}
        />
      </div>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </li>
  );
}

/**
 * Onde está o dinheiro do estoque, por departamento, e quanto tempo ele dura no
 * ritmo de venda dos últimos 90 dias. Departamento com muito estoque e muitos
 * dias é onde a compra está à frente da venda.
 */
export function DepartmentStock({
  departments,
}: {
  departments: InventoryDashboardDepartmentDto[] | undefined;
}) {
  if (!departments) return <Skeleton className="h-[320px] rounded-xl" />;

  return (
    <ChartCard
      title="Por departamento"
      description="Estoque a custo e quanto tempo dura no ritmo dos últimos 90 dias"
    >
      {departments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum produto com estoque.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="department-stock">
          {departments.map((department) => (
            <ShareRow
              key={department.departmentId}
              label={department.name}
              value={department.stockCost}
              share={department.sharePercent}
              detail={`${department.groups.toLocaleString("pt-BR")} produtos · ${describeStockDays(department.stockDays)}`}
            />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/**
 * A idade do estoque pela data de entrada dos lotes. A carga da abertura (até
 * 31/08/2026) e o saldo sem lote ficam em cinza, fora da escala de idade: a
 * data deles não diz quando a mercadoria chegou.
 */
export function StockAge({ bands }: { bands: InventoryDashboardAgeBandDto[] | undefined }) {
  if (!bands) return <Skeleton className="h-[320px] rounded-xl" />;

  return (
    <ChartCard title="Idade do estoque" description="Há quanto tempo o estoque de hoje entrou, a custo">
      {bands.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum produto com estoque.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="stock-age">
          {bands.map((band) => (
            <ShareRow
              key={band.band}
              label={band.label}
              value={band.stockCost}
              share={band.sharePercent}
              detail={`${band.stockUnits.toLocaleString("pt-BR")} un.`}
              muted={band.band === "opening" || band.band === "noLot"}
            />
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
