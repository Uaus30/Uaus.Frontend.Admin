export type {
  ReceiptData,
  ReceiptItem,
  ReceiptPayment,
  ReceiptStore,
  ReceiptStoreCredit,
  StoreInfo,
} from "./types";
export type { SaleItemLike, SaleLike, SaleReceiptContext } from "./from-sale";
export type {
  SalesReportData,
  SalesReportPaymentTotal,
  SalesReportSale,
  SalesReportSummary,
} from "./sales-report";

export { STORE_LOGO_DATA_URI } from "./logo";
export { RECEIPT_FOOTER_MESSAGE, STORE_INFO, resolveStoreInfo } from "./store-info";
export { formatReceiptCurrency } from "./document";
export { buildReceiptHtml, computeItemsSubtotal, computePromotionSavings } from "./render";
export { buildReceiptText } from "./text";
export { buildSalesReportHtml, printSalesReport } from "./sales-report";
export { buildReceiptFromSale } from "./from-sale";
export { printReceipt, printReceiptHtml, waitForScreenToSettle } from "./print";
export type { StoreCreditTicket } from "./store-credit";
export { buildStoreCreditHtml, buildStoreCreditText, printStoreCredit } from "./store-credit";
export type { LoyaltyStatementReceipt, ReceiptLoyalty, StatementStampLine } from "./loyalty";
export { buildLoyaltyStatementHtml, loyaltyReceiptBlock, printLoyaltyStatement } from "./loyalty";
export type {
  ReceiptImageItem,
  ReceiptImageLoyalty,
  ReceiptImageModel,
  ReceiptImageRow,
} from "./image-model";
export { buildReceiptImageModel } from "./image-model";
export type { ReceiptImageOptions } from "./image-render";
export { RECEIPT_IMAGE_WIDTH, renderReceiptImage, wrapText } from "./image-render";
