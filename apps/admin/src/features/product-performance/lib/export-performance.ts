import { marginPercent } from "@workspace/core";
import type {
  ProductPerformanceItemDto,
  ProductPerformanceList,
  ProductPerformanceListDto,
} from "@workspace/api-client-react";
import { ACTION_INFO, CLASS_INFO } from "./performance";

/** Como cada lista se chama na planilha e no nome do arquivo. */
export const LIST_INFO: Record<ProductPerformanceList, { titulo: string; arquivo: string }> = {
  Best: { titulo: "Melhores", arquivo: "desempenho-melhores" },
  Worst: { titulo: "Vendem mal", arquivo: "desempenho-vendem-mal" },
  Stalled: { titulo: "Parados", arquivo: "desempenho-parados" },
};

type Valor = string | number | null;

/** Uma coluna da planilha: rótulo, largura e como tirar o valor da linha. */
type Coluna = {
  header: string;
  width: number;
  /** Número sai como NÚMERO, para o Excel somar, filtrar e ordenar. */
  value: (item: ProductPerformanceItemDto) => Valor;
  numFmt?: string;
};

const REAIS = '"R$" #,##0.00';
const PERCENTUAL = "0.0%";

/** Pontos percentuais da API (41,89) viram fração (0,4189) para o formato `%` do Excel. */
const fracao = (pontos: number | null | undefined): number | null => (pontos == null ? null : pontos / 100);

/**
 * As colunas, na ordem da tela e com o que a tela esconde no `title`.
 *
 * <b>As duas margens vão separadas.</b> Na tela a coluna mostra a realizada para
 * quem vendeu e a de entrada para quem não vendeu, com a palavra "entrada"
 * embaixo. Numa planilha a palavra se perde no primeiro filtro, e um parado
 * apareceria com "margem 62%" ao lado de quem vendeu de verdade.
 *
 * <b>"Nunca vendeu" é coluna própria</b>, e não um texto dentro de "Dias sem
 * vender": texto misturado com número numa coluna estraga a ordenação do Excel.
 */
export const PERFORMANCE_COLUMNS: Coluna[] = [
  { header: "Posição", width: 9, value: (item) => item.rank, numFmt: "0" },
  { header: "Produto", width: 44, value: (item) => item.productName },
  { header: "Código de barras", width: 18, value: (item) => item.barcode },
  { header: "Categoria", width: 22, value: (item) => item.categoryName ?? "" },
  { header: "Fornecedor", width: 22, value: (item) => item.supplierName ?? "" },
  { header: "Nota", width: 8, value: (item) => item.score, numFmt: "0.0" },
  { header: "Situação", width: 11, value: (item) => CLASS_INFO[item.class]?.rotulo ?? "" },
  { header: "Ação sugerida", width: 20, value: (item) => ACTION_INFO[item.action]?.rotulo ?? "" },
  { header: "Vendidos (un.)", width: 14, value: (item) => item.units, numFmt: "0" },
  { header: "Vendas", width: 9, value: (item) => item.sales, numFmt: "0" },
  { header: "Semanas com venda", width: 12, value: (item) => item.weeksWithSales, numFmt: "0" },
  { header: "Faturamento", width: 13, value: (item) => item.revenue, numFmt: REAIS },
  { header: "Lucro", width: 12, value: (item) => item.profit, numFmt: REAIS },
  {
    header: "Margem vendida",
    width: 11,
    value: (item) => (item.units > 0 ? fracao(item.margin) : null),
    numFmt: PERCENTUAL,
  },
  {
    header: "Margem de entrada",
    width: 12,
    value: (item) => fracao(marginPercent(item.costPrice, item.price)),
    numFmt: PERCENTUAL,
  },
  { header: "Preço", width: 11, value: (item) => item.price, numFmt: REAIS },
  { header: "Custo", width: 11, value: (item) => item.costPrice, numFmt: REAIS },
  { header: "Giro", width: 9, value: (item) => fracao(item.sellThrough), numFmt: PERCENTUAL },
  { header: "Estoque (un.)", width: 12, value: (item) => item.stock, numFmt: "0" },
  { header: "Custo em estoque", width: 15, value: (item) => item.stockCost, numFmt: REAIS },
  {
    header: "Dura (dias)",
    width: 11,
    // Esgotado já acabou (zero); com saldo e sem venda não há ritmo, e a célula
    // fica vazia — "infinito" não é número que o Excel ordene.
    value: (item) => (item.stock <= 0 ? 0 : (item.coverageDays ?? null)),
    numFmt: "0",
  },
  { header: "Em risco", width: 12, value: (item) => item.capitalAtRisk, numFmt: REAIS },
  { header: "Dias sem vender", width: 12, value: (item) => item.daysWithoutSelling ?? null, numFmt: "0" },
  { header: "Nunca vendeu", width: 12, value: (item) => (item.daysWithoutSelling == null ? "Sim" : "") },
  { header: "Dias na loja", width: 11, value: (item) => item.daysInStore ?? null, numFmt: "0" },
];

/** As linhas da planilha, sem o cabeçalho — separadas do ExcelJS para serem testáveis. */
export function performanceSheetRows(produtos: ProductPerformanceItemDto[]): Valor[][] {
  return produtos.map((produto) => PERFORMANCE_COLUMNS.map((coluna) => coluna.value(produto)));
}

/** "2026-09-05T00:00:00" vira "05/09/2026" sem passar por `Date` — e, portanto, por fuso. */
function diaDaApi(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

/**
 * A aba "Sobre": de onde e de quando a planilha saiu.
 *
 * Uma planilha baixada vive mais que a tela e vai para quem não a viu. Sem
 * período e origem, ninguém sabe dizer depois se "parado" era em 30 ou em 90
 * dias, nem se o saldo era o de ontem às 19h ou o daquela hora.
 */
export function performanceAboutRows(lista: ProductPerformanceListDto, geradoEm: Date): [string, Valor][] {
  return [
    ["Lista", LIST_INFO[lista.list]?.titulo ?? lista.list],
    ["Período", `${diaDaApi(lista.startDate)} a ${diaDaApi(lista.endDate)} (${lista.periodDays} dias)`],
    [
      "Origem",
      lista.snapshotAt
        ? `Apuração diária de ${diaDaApi(lista.snapshotAt)}, tirada às 19h`
        : "Calculado ao vivo, no momento da exportação",
    ],
    ["Produtos", lista.products.length],
    ["Gerado em", geradoEm.toLocaleString("pt-BR")],
    ["Nota", "Mede só a venda: margem, resultado e constância, contra a própria loja. Parado tira zero."],
  ];
}

/**
 * Exporta uma lista inteira do desempenho de produtos em XLSX.
 *
 * O mesmo molde da exportação de estoque baixo: ExcelJS por `import()`
 * dinâmico (a biblioteca é grande e só serve ao botão), cabeçalho escuro em
 * negrito, painel congelado e autofiltro — a planilha abre pronta para filtrar,
 * que é o que se faz com quatrocentos parados.
 */
export async function exportPerformanceToXlsx(
  lista: ProductPerformanceListDto,
  fileName: string,
): Promise<void> {
  const ExcelJS = await import("exceljs");

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Uaus Admin";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(LIST_INFO[lista.list]?.titulo ?? "Produtos", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = PERFORMANCE_COLUMNS.map((coluna) => ({ header: coluna.header, width: coluna.width }));

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
  header.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  header.height = 30;

  for (const valores of performanceSheetRows(lista.products)) {
    const row = sheet.addRow(valores);
    PERFORMANCE_COLUMNS.forEach((coluna, index) => {
      if (coluna.numFmt) row.getCell(index + 1).numFmt = coluna.numFmt;
    });
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: PERFORMANCE_COLUMNS.length } };

  const sobre = workbook.addWorksheet("Sobre");
  sobre.columns = [{ width: 12 }, { width: 90 }];
  for (const linha of performanceAboutRows(lista, new Date())) {
    sobre.addRow(linha).getCell(1).font = { bold: true };
  }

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
