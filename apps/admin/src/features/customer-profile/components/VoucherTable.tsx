import { Fragment } from "react";
import type { CustomerProfileVoucherDto } from "@workspace/api-client-react";
import { formatCurrency } from "@workspace/core";
import { ChartCard } from "@/features/dashboard/components/chart-primitives";

const integer = (value: number) => value.toLocaleString("pt-BR");

/**
 * Os vales de volta de cada campanha: entregues no caixa e, embaixo, os usos de
 * cada cupom ligado a ela. O vale é papel e não carrega quem o recebeu, então o
 * elo é o cupom da campanha — e a mesma campanha costuma ter o cupom de rua
 * (NATAL2026) e o do vale (VOLTA5), os dois de R$ 5. Somados, o uso do cupom de
 * rua pareceria volta de cliente; por isso cada código tem a sua linha.
 */
export function VoucherTable({ vouchers }: { vouchers: CustomerProfileVoucherDto[] }) {
  return (
    <ChartCard
      title="Vales de volta"
      description="Entregues no caixa e, embaixo, os cupons da campanha usados no período, um por linha. A volta é o cupom do vale (o VOLTA5); vale entregue em dezembro volta em janeiro."
    >
      {vouchers.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Nenhuma campanha entrega vale neste período. O vale se configura em Marketing › Campanhas.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="py-2 text-left font-medium">Campanha</th>
              <th className="hidden py-2 text-right font-medium sm:table-cell">Vale</th>
              <th className="py-2 text-right font-medium">Entregues</th>
              <th className="py-2 text-right font-medium">Usados</th>
              <th className="hidden py-2 text-right font-medium sm:table-cell">Desconto dado</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map((row) => (
              <Fragment key={row.campaignId}>
                <tr className="border-t border-border/50">
                  <td className="py-2 font-medium">{row.campaignName}</td>
                  <td className="hidden py-2 text-right tabular-nums sm:table-cell">
                    {row.voucherValue != null ? formatCurrency(row.voucherValue) : "—"}
                  </td>
                  <td className="py-2 text-right tabular-nums">{integer(row.handedOut)}</td>
                  <td className="py-2" />
                  <td className="hidden py-2 sm:table-cell" />
                </tr>
                {(row.coupons ?? []).length === 0 ? (
                  <tr className="text-muted-foreground">
                    <td colSpan={5} className="pb-2 pl-4 text-xs">
                      Nenhum cupom da campanha usado no período.
                    </td>
                  </tr>
                ) : (
                  (row.coupons ?? []).map((coupon) => (
                    <tr key={coupon.code} className="text-muted-foreground">
                      <td className="py-1 pl-4">Cupom {coupon.code}</td>
                      <td className="hidden py-1 sm:table-cell" />
                      <td className="py-1" />
                      <td className="py-1 text-right tabular-nums text-foreground">
                        {integer(coupon.redeemed)}
                      </td>
                      <td className="hidden py-1 text-right tabular-nums sm:table-cell">
                        {formatCurrency(coupon.redeemedDiscount)}
                      </td>
                    </tr>
                  ))
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </ChartCard>
  );
}
