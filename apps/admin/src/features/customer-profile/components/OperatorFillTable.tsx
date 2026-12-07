import type { CustomerProfileOperatorDto } from "@workspace/api-client-react";
import { ChartCard } from "@/features/dashboard/components/chart-primitives";
import { percentOf } from "../lib/customer-profile";

const integer = (value: number) => value.toLocaleString("pt-BR");

/** O preenchimento por operador: quem anota o perfil da venda sem cliente, e quem não. */
export function OperatorFillTable({ operators }: { operators: CustomerProfileOperatorDto[] }) {
  return (
    <ChartCard
      title="Preenchimento por operador"
      description="Das vendas sem cliente, quantas ganharam o perfil anotado — e os clientes novos e vales de cada um"
    >
      {operators.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma venda no período.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="py-2 text-left font-medium">Operador</th>
              <th className="hidden py-2 text-right font-medium sm:table-cell">Vendas</th>
              <th className="py-2 text-right font-medium">Sem cliente</th>
              <th className="py-2 text-right font-medium">Anotado</th>
              <th className="hidden py-2 text-right font-medium md:table-cell">Clientes novos</th>
              <th className="hidden py-2 text-right font-medium md:table-cell">Vales</th>
            </tr>
          </thead>
          <tbody>
            {operators.map((row) => (
              <tr key={row.name} className="border-t border-border/50">
                <td className="py-2">{row.name}</td>
                <td className="hidden py-2 text-right tabular-nums sm:table-cell">{integer(row.sales)}</td>
                <td className="py-2 text-right tabular-nums">{integer(row.salesWithoutCustomer)}</td>
                <td className="py-2 text-right tabular-nums">
                  {integer(row.observedProfiles)}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({percentOf(row.observedProfiles, row.salesWithoutCustomer)})
                  </span>
                </td>
                <td className="hidden py-2 text-right tabular-nums md:table-cell">
                  {integer(row.newCustomers)}
                </td>
                <td className="hidden py-2 text-right tabular-nums md:table-cell">
                  {integer(row.vouchersHandedOut)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ChartCard>
  );
}
