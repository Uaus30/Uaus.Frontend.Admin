import { Skeleton } from "@workspace/ui";
import { CUSTOMER_GENDER_LABEL, OBSERVED_AGE_RANGE_LABEL } from "@workspace/api-client-react";
import { CustomerProfileHeader } from "@/features/customer-profile/components/CustomerProfileHeader";
import { CustomerProfileKpis } from "@/features/customer-profile/components/CustomerProfileKpis";
import { LoadError } from "@/features/customer-profile/components/LoadError";
import { NewCustomersChart } from "@/features/customer-profile/components/NewCustomersChart";
import { OperatorFillTable } from "@/features/customer-profile/components/OperatorFillTable";
import { ProfileSliceTable } from "@/features/customer-profile/components/ProfileSliceTable";
import { VoucherTable } from "@/features/customer-profile/components/VoucherTable";
import { useCustomerProfileReport } from "@/features/customer-profile/hooks/useCustomerProfileReport";
import { sliceRows } from "@/features/customer-profile/lib/customer-profile";

/**
 * Relatórios › Perfil dos clientes (06/12/2026): quem compra na loja, somando a
 * ficha do cliente com o que o caixa anotou na venda sem cliente.
 */
export default function CustomerProfile() {
  const page = useCustomerProfileReport();
  const report = page.report;

  return (
    <div className="flex flex-col gap-6">
      <CustomerProfileHeader preset={page.preset} onPresetChange={page.setPreset} />

      {page.isError && !report ? (
        <LoadError onRetry={page.retry} />
      ) : page.isLoading || !report ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-32 rounded-xl" />
          ))}
          <Skeleton className="h-[340px] rounded-xl sm:col-span-2 xl:col-span-4" />
        </div>
      ) : (
        <>
          <CustomerProfileKpis report={report} />
          <NewCustomersChart days={report.days} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ProfileSliceTable
              title="Sexo"
              description="Vendas de cada perfil; vendas anteriores à anotação no caixa ficam em “Sem o dado”"
              rows={sliceRows(report.genders, CUSTOMER_GENDER_LABEL, "Sem o dado")}
            />
            <ProfileSliceTable
              title="Faixa de idade"
              description="As quatro faixas de olho; a do cadastro entra convertida, pela data de nascimento quando há"
              rows={sliceRows(report.ageRanges, OBSERVED_AGE_RANGE_LABEL, "Sem o dado")}
            />
          </div>
          <OperatorFillTable operators={report.operators} />
          <VoucherTable vouchers={report.vouchers} />
        </>
      )}
    </div>
  );
}
