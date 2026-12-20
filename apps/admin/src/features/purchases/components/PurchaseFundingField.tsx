import { Wallet } from "lucide-react";
import { PURCHASE_FUNDING_SOURCE } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";

interface PurchaseFundingFieldProps {
  /** `PURCHASE_FUNDING_SOURCE`. */
  fundingSource: number;
  /** Id do sócio, como string do select; vazio sem sócio. */
  fundingPartnerId: string;
  partners: Array<{ id: number; name: string }>;
  onSourceChange: (source: number) => void;
  onPartnerChange: (partnerId: string) => void;
  readOnly: boolean;
}

/**
 * "Pago com" da compra (carteira, 29/11/2026, item 7 do dono): o caixa da loja,
 * o padrão, ou o bolso de um sócio. Com aporte, a compra paga entra como aporte
 * do sócio no Capital de Giro e não consome o caixa — por isso a faixa da compra
 * deixa de contar o valor dela.
 */
export function PurchaseFundingField({
  fundingSource,
  fundingPartnerId,
  partners,
  onSourceChange,
  onPartnerChange,
  readOnly,
}: PurchaseFundingFieldProps) {
  const comAporte = fundingSource === PURCHASE_FUNDING_SOURCE.PartnerContribution;

  return (
    <div className="space-y-2">
      {/* `w-fit`: o rótulo ia de ponta a ponta da linha, e clicar no vazio ao lado
          do texto abria a lista do "Pago com" (pedido do dono, 19/12/2026). */}
      <label
        htmlFor="purchase-funding-source"
        className="flex w-fit items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground"
      >
        <Wallet className="h-3.5 w-3.5" />
        Pago com
      </label>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Select
          value={String(fundingSource)}
          onValueChange={(value) => onSourceChange(Number(value))}
          disabled={readOnly}
        >
          <SelectTrigger id="purchase-funding-source" className="h-10 bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={String(PURCHASE_FUNDING_SOURCE.Cash)}>Saldo do caixa</SelectItem>
            <SelectItem value={String(PURCHASE_FUNDING_SOURCE.PartnerContribution)}>
              Aporte de sócio
            </SelectItem>
          </SelectContent>
        </Select>
        {comAporte && (
          <Select value={fundingPartnerId} onValueChange={onPartnerChange} disabled={readOnly}>
            <SelectTrigger aria-label="Sócio que pagou" className="h-10 bg-background">
              <SelectValue placeholder="Qual sócio pagou?" />
            </SelectTrigger>
            <SelectContent>
              {partners.map((partner) => (
                <SelectItem key={partner.id} value={String(partner.id)}>
                  {partner.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {comAporte
          ? "A compra entra como aporte do sócio no Capital de Giro (quando estiver A caminho) e não consome o caixa."
          : "Sai do Capital de Giro da carteira quando estiver A caminho."}
      </p>
    </div>
  );
}
