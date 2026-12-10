// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { InventoryItemDto } from "@workspace/api-client-react";
import { INVENTORY_CSV_HEADER, buildInventoryCsv, inventoryCsvFileName } from "../inventory-csv";
import {
  compactMoney,
  describeStockDays,
  formatPercent1,
  monthLabel,
  summarizeMonths,
} from "../dashboard-format";

const caneca: InventoryItemDto = {
  id: 1,
  productName: 'CANECA "GATO"',
  barcode: "7891234567890",
  supplierName: "",
  categoryName: "Cozinha",
  stock: 3,
  unitCost: 4.5,
  unitSale: 12.9,
  totalCost: 13.5,
  mercadoria: 38.7,
  estimatedProfit: 25.2,
  marginPercentage: 65.116,
};

describe("planilha do inventário", () => {
  it("começa com o BOM e o cabeçalho, separa por ponto e vírgula e usa vírgula decimal", () => {
    const csv = buildInventoryCsv([caneca]);
    const [cabecalho, linha] = csv.replace("\uFEFF", "").split("\r\n");

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(cabecalho).toBe(INVENTORY_CSV_HEADER);
    expect(linha).toBe(
      '"CANECA ""GATO""";"7891234567890";"Não informado";"Cozinha";3;4,5;12,9;13,5;38,7;25,2;65,1%',
    );
  });

  it("o nome do arquivo leva a data do dia", () => {
    expect(inventoryCsvFileName(new Date(2026, 11, 10))).toBe("Inventario_Produtos_10-12-2026.csv");
  });
});

describe("formatos do painel", () => {
  it("mês em texto curto", () => {
    expect(monthLabel("2026-12")).toBe("dez/26");
    expect(monthLabel("2027-01")).toBe("jan/27");
    expect(monthLabel("lixo")).toBe("lixo");
  });

  it("percentual com uma casa e dinheiro compacto para o eixo", () => {
    expect(formatPercent1(62.857)).toBe("62,9%");
    expect(compactMoney(950)).toBe("950");
    expect(compactMoney(1_250)).toBe("1,3 mil");
    expect(compactMoney(37_552)).toBe("38 mil");
    expect(compactMoney(1_200_000)).toBe("1,2 mi");
  });

  it("soma o comprado e o vendido do período", () => {
    expect(
      summarizeMonths([
        { month: "2026-11", isCurrentMonth: false, invested: 1000, costOfSales: 600, revenue: 1500 },
        { month: "2026-12", isCurrentMonth: true, invested: 0, costOfSales: 150, revenue: 400 },
      ]),
    ).toEqual({ invested: 1000, costOfSales: 750, difference: 250 });
  });

  it("dias de estoque em texto, e sem venda quando não há ritmo", () => {
    expect(describeStockDays(120)).toBe("dura 120 dias no ritmo atual");
    expect(describeStockDays(1)).toBe("dura 1 dia no ritmo atual");
    expect(describeStockDays(undefined)).toBe("sem venda nos últimos 90 dias");
  });
});
