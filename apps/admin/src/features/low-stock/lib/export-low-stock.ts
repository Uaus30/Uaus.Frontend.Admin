import { formatShortDate } from "@workspace/core";
import { forecastStatusLabel, outOfControlLabel } from "@/lib/stock-control";
import type { LowStockItem } from "../types";

/** Uma coluna da planilha: rótulo, largura e como tirar o valor do item. */
type Coluna = {
  header: string;
  width: number;
  /** Valor da célula. Número sai como NÚMERO, para o Excel somar e ordenar. */
  value: (item: LowStockItem) => string | number | Date | null;
  /** Formato do Excel, quando o valor é número ou data. */
  numFmt?: string;
};

const COLUNAS: Coluna[] = [
  { header: "Produto", width: 42, value: (item) => item.productName },
  { header: "Código de barras", width: 18, value: (item) => item.barcode },
  { header: "Categoria", width: 22, value: (item) => item.categoryName },
  { header: "Fornecedor", width: 22, value: (item) => item.supplierName ?? "" },
  // A cidade e a última compra entraram com a Lista de Compras (14/10/2026): é
  // por elas que se planeja a viagem, e a planilha é o que vai junto nela.
  { header: "Cidade do fornecedor", width: 20, value: (item) => item.supplierCity ?? "" },
  { header: "Estoque", width: 10, value: (item) => item.stock, numFmt: "0" },
  { header: "Mínimo", width: 10, value: (item) => item.effectiveMinStock ?? item.minStock, numFmt: "0" },
  { header: "Preço", width: 12, value: (item) => item.price, numFmt: '"R$" #,##0.00' },
  { header: "Custo", width: 12, value: (item) => item.costPrice, numFmt: '"R$" #,##0.00' },
  {
    header: "Última venda",
    width: 14,
    // Sai como TEXTO no formato brasileiro: a data vem em horário da loja e
    // convertê-la para o serial do Excel arriscaria o deslocamento de fuso que
    // o repositório já pagou uma vez.
    value: (item) => (item.lastSaleAt ? formatShortDate(item.lastSaleAt) : "Nunca vendido"),
  },
  { header: "Vendas 30d", width: 12, value: (item) => item.recentSales ?? 0, numFmt: "0" },
  {
    header: "Última compra (un.)",
    width: 18,
    value: (item) => item.lastPurchaseQuantity ?? null,
    numFmt: "0",
  },
  {
    header: "Data da última compra",
    width: 20,
    // Texto, pelo mesmo motivo da "Última venda".
    value: (item) => (item.lastPurchaseDate ? formatShortDate(item.lastPurchaseDate) : ""),
  },
  // Só o mais recente: a planilha vai para quem compra, e o link precisa ser um
  // endereço só na célula, não uma lista dentro dela (19/12/2026).
  { header: "Link da última compra", width: 34, value: (item) => item.lastPurchaseLinks?.[0]?.url ?? "" },
  {
    header: "Demanda/dia",
    width: 13,
    value: (item) => item.averageDailySales ?? 0,
    numFmt: "0.00",
  },
  {
    header: "Mediana/mês",
    width: 13,
    value: (item) => item.monthlySalesMedian ?? null,
    numFmt: "0.0",
  },
  {
    header: "Dura (dias)",
    width: 12,
    value: (item) => item.daysOfCover ?? null,
    numFmt: "0.0",
  },
  {
    header: "Compra em aberto",
    width: 17,
    value: (item) => (item.hasOpenPurchase ? "Sim" : "Não"),
  },
  {
    header: "Controle",
    width: 24,
    value: (item) => outOfControlLabel(item) || forecastStatusLabel(item.forecastStatus) || "Controlado",
  },
];

/**
 * Coluna do saldo (base 1), achada pelo cabeçalho: o índice fixo pintava de
 * vermelho a coluna errada assim que uma coluna nova entrasse antes dela.
 */
const STOCK_COLUMN = COLUNAS.findIndex((coluna) => coluna.header === "Estoque") + 1;

/**
 * Exporta o relatório de estoque baixo em XLSX, com cabeçalho formatado.
 *
 * XLSX de verdade (ExcelJS), e não CSV renomeado como o inventário faz: o
 * pedido é cabeçalho formatado, e CSV não carrega formato nenhum — quem abre
 * ainda precisa acertar separador e largura à mão.
 *
 * A biblioteca entra por `import()` dinâmico: ela é grande e só serve a este
 * botão, então fica fora do pacote inicial do admin e só baixa quando alguém
 * exporta.
 *
 * O cabeçalho é negrito sobre fundo escuro, com painel congelado e autofiltro:
 * a planilha abre pronta para filtrar e ordenar, que é o que se faz com um
 * relatório de reposição.
 *
 * Serve às duas telas da feature; a Lista de Compras passa o nome da aba.
 */
export async function exportLowStockToXlsx(
  items: LowStockItem[],
  fileName: string,
  sheetName = "Estoque baixo",
): Promise<void> {
  const ExcelJS = await import("exceljs");

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Uaus Admin";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = COLUNAS.map((coluna) => ({ header: coluna.header, width: coluna.width }));

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
  header.alignment = { vertical: "middle", horizontal: "center" };
  header.height = 22;

  for (const item of items) {
    const row = sheet.addRow(COLUNAS.map((coluna) => coluna.value(item)));

    COLUNAS.forEach((coluna, index) => {
      if (coluna.numFmt) row.getCell(index + 1).numFmt = coluna.numFmt;
    });

    // O que já está no mínimo sai com o saldo em vermelho — a planilha é lida de
    // cima a baixo, e a cor é o que separa urgência de contexto.
    if (item.stock <= (item.effectiveMinStock ?? item.minStock)) {
      row.getCell(STOCK_COLUMN).font = { color: { argb: "FFB91C1C" }, bold: true };
    }
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUNAS.length } };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
