import { round2 } from "@workspace/core";
import {
  formatReceiptCurrency,
  formatReceiptDate,
  formatReceiptQuantity,
  formatReceiptTime,
  resolveStore,
} from "./document";
import { computeItemsSubtotal, computePromotionSavings, sanitizeReceiptNotes } from "./render";
import type { ReceiptData } from "./types";

/** O tom de uma linha: decide a cor no desenho, nunca a conta. */
export type ReceiptImageTone = "default" | "discount" | "surcharge" | "muted";

/** Uma linha "rótulo à esquerda, valor à direita". */
export interface ReceiptImageRow {
  label: string;
  value: string;
  tone?: ReceiptImageTone;
}

/** Um produto: nome, total da linha e, embaixo, a quantidade a preço de tabela. */
export interface ReceiptImageItem {
  name: string;
  total: string;
  detail: string;
  adjustments: ReceiptImageRow[];
}

/** O cartão fidelidade na imagem: as casas e as frases. */
export interface ReceiptImageLoyalty {
  stamps: number;
  stampsRequired: number;
  headline: string;
  nextLine: string;
  expiresLine: string | null;
}

/** Tudo que a imagem desenha, já em texto. */
export interface ReceiptImageModel {
  storeName: string;
  /** Selo do alto: pagamento confirmado, sem internet ou cancelada. */
  badge: { text: string; tone: "success" | "warning" | "danger" };
  total: string;
  /** "06/12/2026 · 21:53" — a pílula da data. */
  dateLabel: string;
  saleLabel: string;
  items: ReceiptImageItem[];
  totals: ReceiptImageRow[];
  payments: ReceiptImageRow[];
  savings: string | null;
  loyalty: ReceiptImageLoyalty | null;
  notes: string | null;
  footer: string[];
}

/**
 * Reais com o espaço comum depois do "R$": o inquebrável do `Intl` vira
 * quadradinho em fonte que não o tem, e a imagem não tem como corrigir depois.
 */
const money = (value: number) => formatReceiptCurrency(value).replace(/\s/g, " ");

/**
 * O comprovante em imagem, em texto pronto (06/12/2026).
 *
 * Pedido do dono: o "Compartilhar" manda uma **imagem** bem formatada, como a
 * das maquininhas, e não o texto corrido do WhatsApp. A conta é a MESMA do papel
 * e do texto (`buildReceiptHtml`, `buildReceiptText`), linha por linha: item com
 * promoção, desconto e acréscimo; subtotal, desconto da venda e cupom; total,
 * pagamento, troco e economia. Três comprovantes da mesma venda que não fecham
 * igual seriam pior que nenhum — por isso a conta mora aqui, testada, e o
 * desenho (`renderReceiptImage`) só pinta o que recebe.
 */
export function buildReceiptImageModel(data: ReceiptData): ReceiptImageModel {
  const store = resolveStore(data.store);
  const discount = data.discount ?? 0;
  const savings = computePromotionSavings(data.items);

  const badge: ReceiptImageModel["badge"] = data.cancelled
    ? { text: "Venda cancelada", tone: "danger" }
    : data.offline
      ? { text: "Registrada sem internet", tone: "warning" }
      : { text: "Pagamento confirmado", tone: "success" };

  const items = data.items.map<ReceiptImageItem>((item) => {
    const unitDiscount = Math.max(0, item.unitDiscount ?? 0);
    const unitSurcharge = Math.max(0, item.unitSurcharge ?? 0);
    const unitPromotion = Math.min(unitDiscount, Math.max(0, item.unitPromotionDiscount ?? 0));
    const unitManual = round2(unitDiscount - unitPromotion);
    const listUnitPrice = round2(item.unitPrice + unitDiscount - unitSurcharge);
    const adjustments: ReceiptImageRow[] = [];
    if (unitSurcharge > 0) {
      const reason = item.surchargeReason?.trim();
      adjustments.push({
        label: reason ? `Acréscimo (${reason})` : "Acréscimo",
        value: `+ ${money(round2(unitSurcharge * item.quantity))}`,
        tone: "surcharge",
      });
    }
    if (unitPromotion > 0) {
      adjustments.push({
        label: "Promoção",
        value: `- ${money(round2(unitPromotion * item.quantity))}`,
        tone: "discount",
      });
    }
    if (unitManual > 0) {
      adjustments.push({
        label: "Desconto",
        value: `- ${money(round2(unitManual * item.quantity))}`,
        tone: "discount",
      });
    }
    return {
      name: item.name,
      total: money(item.quantity * item.unitPrice),
      detail: `${formatReceiptQuantity(item.quantity)} ${item.unit || "UN"} x ${money(listUnitPrice)}`,
      adjustments,
    };
  });

  const totals: ReceiptImageRow[] = [];
  const storeCredits = data.storeCredits ?? [];
  if (discount > 0 || data.coupon || storeCredits.length > 0) {
    totals.push({ label: "Subtotal", value: money(computeItemsSubtotal(data.items)) });
  }
  if (discount > 0) totals.push({ label: "Desconto", value: `- ${money(discount)}`, tone: "discount" });
  if (data.coupon) {
    const label = data.coupon.label.trim();
    totals.push({
      label: `Cupom ${data.coupon.code}${label ? ` (${label})` : ""}`,
      value: `- ${money(data.coupon.amount)}`,
      tone: "discount",
    });
  }

  for (const credit of storeCredits) {
    totals.push({ label: `Vale-troca ${credit.code}`, value: `- ${money(credit.amount)}`, tone: "discount" });
  }

  const payments: ReceiptImageRow[] = data.payments.map((payment) => ({
    label:
      payment.installments && payment.installments > 1
        ? `${payment.name} (${payment.installments}x)`
        : payment.name,
    value: payment.amount == null ? "" : money(payment.amount),
  }));
  if (data.amountReceived != null) payments.push({ label: "Recebido", value: money(data.amountReceived) });
  if (data.change != null && data.change > 0) payments.push({ label: "Troco", value: money(data.change) });

  const createdAt = data.createdAt;
  const saleLabel = data.offline
    ? `Venda ${data.saleId} · número provisório`
    : data.reprint
      ? `Venda ${data.saleId} · segunda via`
      : `Venda ${data.saleId}`;

  return {
    storeName: store.name,
    badge,
    total: money(data.total),
    dateLabel: `${formatReceiptDate(createdAt)} · ${formatReceiptTime(createdAt)}`,
    saleLabel,
    items,
    totals,
    payments,
    savings: savings > 0 ? `Você economizou ${money(savings)}` : null,
    loyalty: data.loyalty ? loyaltyLines(data.loyalty) : null,
    notes: sanitizeReceiptNotes(data.notes) || null,
    footer: [store.footerMessage.trim(), "Documento sem valor fiscal"].filter(Boolean),
  };
}

function loyaltyLines(loyalty: NonNullable<ReceiptData["loyalty"]>): ReceiptImageLoyalty {
  const headline = loyalty.cardCompleted
    ? "Cartão completo! O novo já começou."
    : loyalty.stamped
      ? "Esta compra ganhou 1 carimbo."
      : "Esta compra não ganhou carimbo.";
  return {
    stamps: loyalty.stamps,
    stampsRequired: loyalty.stampsRequired,
    headline,
    nextLine:
      loyalty.toNextReward > 0
        ? `Faltam ${loyalty.toNextReward} para o prêmio de ${loyalty.nextRewardLabel.replace(/\s/g, " ")}.`
        : `Prêmio de ${loyalty.nextRewardLabel.replace(/\s/g, " ")} liberado para a próxima compra.`,
    expiresLine: loyalty.expiresAt ? `Válido até ${formatReceiptDate(loyalty.expiresAt)}` : null,
  };
}
