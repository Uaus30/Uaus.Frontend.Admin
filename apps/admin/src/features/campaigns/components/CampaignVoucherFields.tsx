import { Banknote } from "lucide-react";
import { Input, Label } from "@workspace/ui";
import type { CampaignForm } from "../types";

interface CampaignVoucherFieldsProps {
  form: CampaignForm;
  onFormChange: (form: CampaignForm) => void;
}

/**
 * O vale de volta da campanha (06/12/2026).
 *
 * O vale é papel: o cliente que compra acima do mínimo leva um vale para a
 * próxima compra, resgatado depois por um cupom comum (o VOLTA5). Aqui mora só
 * o que o caixa precisa para LEMBRAR de entregar — o aviso no carrinho e o
 * "Entreguei o vale" na tela de encerramento. Cadastrado aqui, repetir a ação
 * em fevereiro não pede mexer no sistema.
 *
 * O mínimo é lembrete, não trava: o operador pode entregar abaixo dele a um bom
 * cliente (decisão do dono, 06/12/2026).
 */
export function CampaignVoucherFields({ form, onFormChange }: CampaignVoucherFieldsProps) {
  return (
    <fieldset className="space-y-3 rounded-lg border border-border p-4">
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
        <Banknote className="h-4 w-4 text-emerald-600" aria-hidden /> Vale de volta
      </legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="campaign-voucher-value">Valor do vale (R$)</Label>
          <Input
            id="campaign-voucher-value"
            inputMode="decimal"
            placeholder="Sem vale"
            value={form.voucherValue}
            onChange={(event) => onFormChange({ ...form, voucherValue: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="campaign-voucher-minimum">Lembrar a partir de (R$)</Label>
          <Input
            id="campaign-voucher-minimum"
            inputMode="decimal"
            placeholder="Qualquer compra"
            value={form.voucherMinimum}
            onChange={(event) => onFormChange({ ...form, voucherMinimum: event.target.value })}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Em branco = a campanha não entrega vale. Com valor, o caixa lembra o operador de entregar o vale de
        papel nas compras a partir do mínimo, durante o período da campanha — é lembrete, o operador pode
        entregar abaixo dele. O desconto do vale é de um cupom à parte (ex.: VOLTA5).
      </p>
    </fieldset>
  );
}
