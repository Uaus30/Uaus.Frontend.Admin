import {
  divider,
  escapeHtml,
  formatReceiptCurrency,
  formatReceiptDate,
  resolveStore,
  sectionTitle,
  storeHeader,
  wrapPrintDocument,
} from "./document";
import { printReceiptHtml } from "./print";
import type { ReceiptStore, StoreInfo } from "./types";

/** O vale-troca que o cliente leva, no papel ou na mensagem. */
export interface StoreCreditTicket {
  code: string;
  amount: number;
  issuedAt: string | Date;
  /** A compra que teve o item devolvido. */
  saleId: number;
  customerName?: string | null;
  store?: Partial<ReceiptStore> | StoreInfo;
}

/** O que o cliente precisa saber para usar o vale: não vence e vale uma vez só. */
const RULES = ["Apresente este código no caixa.", "Sem data de validade. Vale uma única vez."];

/** O vale em bobina de 80mm: o código grande, que é o que se digita no caixa. */
export function buildStoreCreditHtml(data: StoreCreditTicket): string {
  const store = resolveStore(data.store);
  const customer = data.customerName?.trim();

  return wrapPrintDocument(
    `Vale-troca ${data.code}`,
    `  ${storeHeader(store)}

  ${divider}
  ${sectionTitle("VALE-TROCA")}
  <div style="text-align:center;font-size:30px;font-weight:800;letter-spacing:3px;margin:6px 0">${escapeHtml(data.code)}</div>
  <div style="text-align:center;font-size:22px;font-weight:700;margin-bottom:6px">${formatReceiptCurrency(data.amount)}</div>
  ${customer ? `<div class="consumer">${escapeHtml(customer)}</div>` : ""}

  ${divider}
  ${RULES.map((rule) => `<div class="notes">${rule}</div>`).join("")}
  <div class="meta-line"><span>Referente à compra #${data.saleId}</span><span>${formatReceiptDate(data.issuedAt)}</span></div>
  <div class="fine-print">Documento sem valor fiscal</div>`,
  );
}

/** O vale em texto, para o WhatsApp. */
export function buildStoreCreditText(data: StoreCreditTicket): string {
  const store = resolveStore(data.store);
  return [
    `*${store.name}*`,
    "Vale-troca",
    "",
    `Código: *${data.code}*`,
    `Valor: *${formatReceiptCurrency(data.amount).replace(/\s/g, " ")}*`,
    "",
    ...RULES,
    `Referente à compra #${data.saleId}, em ${formatReceiptDate(data.issuedAt)}.`,
  ].join("\n");
}

/** Imprime o vale na impressora do caixa. */
export function printStoreCredit(data: StoreCreditTicket): Promise<void> {
  return printReceiptHtml(buildStoreCreditHtml(data));
}
