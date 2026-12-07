import type { LucideIcon } from "lucide-react";
import { ClipboardCheck, Sparkles, Ticket, UserCheck } from "lucide-react";
import type { CustomerProfileReportDto } from "@workspace/api-client-react";
import { Card, CardContent } from "@workspace/ui";
import { percentOf } from "../lib/customer-profile";

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card className="border-border/50 bg-card/60">
      <CardContent className="space-y-2 p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
          <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        </div>
        <p className="font-display text-3xl font-bold tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

const integer = (value: number) => value.toLocaleString("pt-BR");

/**
 * Os quatro números do período, os mesmos que o Desempenho do PDV pinta de
 * verde no dia: o que o balcão faz a mais para a loja conhecer quem compra.
 */
export function CustomerProfileKpis({ report }: { report: CustomerProfileReportDto }) {
  const { totals } = report;
  const newIdentified = report.days.reduce((sum, day) => sum + day.newCustomersIdentified, 0);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        icon={Sparkles}
        label="Clientes novos"
        value={integer(totals.newCustomers)}
        hint={`${integer(newIdentified)} saíram com cadastro · pergunta respondida em ${percentOf(totals.firstPurchaseAnswered, totals.sales)} das vendas`}
      />
      <KpiCard
        icon={UserCheck}
        label="Vendas com cliente"
        value={percentOf(totals.salesWithCustomer, totals.sales)}
        hint={`${integer(totals.salesWithCustomer)} de ${integer(totals.sales)} vendas`}
      />
      <KpiCard
        icon={ClipboardCheck}
        label="Perfil anotado"
        value={percentOf(totals.observedProfiles, totals.salesWithoutCustomer)}
        hint={`${integer(totals.observedProfiles)} de ${integer(totals.salesWithoutCustomer)} vendas sem cliente`}
      />
      <KpiCard
        icon={Ticket}
        label="Vales entregues"
        value={integer(totals.vouchersHandedOut)}
        hint="Marcados como entregues na tela de encerramento"
      />
    </div>
  );
}
