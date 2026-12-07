import { AlertTriangle, Banknote } from "lucide-react";
import { Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";
import type { CampaignForm, CouponDto } from "../types";
import { NO_VOUCHER_COUPON, previewVoucherCoupon, voucherCouponChoices } from "../hooks/voucherCouponRules";

interface CampaignVoucherFieldsProps {
  form: CampaignForm;
  onFormChange: (form: CampaignForm) => void;
  /** Os cupons ligados à campanha em edição; vazio numa campanha nova. */
  coupons: CouponDto[];
  /** Campanha já gravada: só ela tem cupom ligado para escolher. */
  isEditing: boolean;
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
 *
 * O cupom que resgata o vale (07/12/2026) é de onde o caixa tira o prazo e a
 * compra mínima que fala ao cliente; a prévia embaixo do select é essa frase —
 * ou, com o cupom inativo, vencido ou esgotado, o aviso em âmbar de que o caixa
 * vai dizer só "Na próxima compra".
 */
export function CampaignVoucherFields({
  form,
  onFormChange,
  coupons,
  isEditing,
}: CampaignVoucherFieldsProps) {
  const hasVoucher = form.voucherValue.trim() !== "";
  const choices = voucherCouponChoices(coupons, form.voucherCouponId);
  const preview = previewVoucherCoupon(coupons, form.voucherCouponId);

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
      <div className="space-y-2">
        <Label htmlFor="campaign-voucher-coupon">Cupom que resgata o vale</Label>
        <Select
          value={form.voucherCouponId != null ? String(form.voucherCouponId) : NO_VOUCHER_COUPON}
          onValueChange={(value) =>
            onFormChange({ ...form, voucherCouponId: value === NO_VOUCHER_COUPON ? null : Number(value) })
          }
          disabled={!hasVoucher || !isEditing}
        >
          <SelectTrigger id="campaign-voucher-coupon">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_VOUCHER_COUPON}>Nenhum — o caixa diz só "na próxima compra"</SelectItem>
            {choices.map((choice) => (
              <SelectItem key={choice.value} value={choice.value}>
                {choice.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {preview && hasVoucher ? (
          preview.tone === "ok" ? (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              No caixa: {preview.text}
            </p>
          ) : (
            <p
              role="status"
              className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400"
            >
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {preview.text}
            </p>
          )
        ) : (
          <p className="text-xs text-muted-foreground">
            {isEditing
              ? "O prazo e a compra mínima que o caixa fala ao cliente saem deste cupom. Ligue o cupom (ex.: VOLTA5, valor fixo) a esta campanha para ele aparecer aqui."
              : "Salve a campanha e ligue a ela o cupom do vale (ex.: VOLTA5); depois, escolha-o aqui."}
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Em branco = a campanha não entrega vale. Com valor, o caixa lembra o operador de entregar o vale de
        papel nas compras a partir do mínimo, durante o período da campanha — é lembrete, o operador pode
        entregar abaixo dele.
      </p>
    </fieldset>
  );
}
