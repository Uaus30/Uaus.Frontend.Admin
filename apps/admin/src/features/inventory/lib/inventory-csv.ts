import type { InventoryItemDto } from "../types";

/** Número no formato brasileiro da planilha: vírgula decimal, sem milhar. */
function decimal(value: number | undefined | null): string {
  return String(value ?? 0).replace(".", ",");
}

/** Texto entre aspas, com as aspas internas dobradas. */
function text(value: string | undefined | null): string {
  return `"${(value ?? "").replace(/"/g, '""')}"`;
}

export const INVENTORY_CSV_HEADER =
  "Produto;Cód. Barras;Fornecedor;Categoria;Estoque;Custo Unit.;Venda Unit.;Custo Total;Mercadoria;Lucro Est.;Margem Est.";

/**
 * A planilha do inventário: uma linha por variação com saldo.
 *
 * - Separador `;` e BOM UTF-8 no começo: é o que o Excel do Windows abre com os
 *   acentos certos e cada campo na sua coluna.
 * - Custo, lucro e margem vêm PRONTOS do servidor, pelos lotes. Recalcular
 *   `estoque × custo unitário` aqui rendia uma planilha diferente da tela: o
 *   unitário é a média arredondada em centavos, e o total é a soma exata dos lotes.
 */
export function buildInventoryCsv(items: InventoryItemDto[]): string {
  const linhas = items.map((item) =>
    [
      text(item.productName),
      text(item.barcode),
      text(item.supplierName || "Não informado"),
      text(item.categoryName),
      String(item.stock ?? 0),
      decimal(item.unitCost),
      decimal(item.unitSale),
      decimal(item.totalCost),
      decimal(item.mercadoria),
      decimal(item.estimatedProfit),
      `${(item.marginPercentage ?? 0).toFixed(1).replace(".", ",")}%`,
    ].join(";"),
  );
  return `\uFEFF${[INVENTORY_CSV_HEADER, ...linhas].join("\r\n")}\r\n`;
}

/** "Inventario_Produtos_10-12-2026.csv". */
export function inventoryCsvFileName(today: Date = new Date()): string {
  const dd = String(today.getDate()).padStart(2, "0");
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  return `Inventario_Produtos_${dd}-${mm}-${today.getFullYear()}.csv`;
}
