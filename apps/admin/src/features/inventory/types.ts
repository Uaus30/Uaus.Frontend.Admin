import type {
  InventoryAgeBand,
  InventoryDashboardAgeBandDto,
  InventoryDashboardDepartmentDto,
  InventoryDashboardDto,
  InventoryDashboardMonthDto,
  InventoryDashboardStalledDto,
  InventoryDashboardStockPointDto,
  InventoryItemDto,
  PurchaseBudgetDto,
  StockCountSummaryDto,
} from "@workspace/api-client-react";

export type {
  InventoryAgeBand,
  InventoryDashboardAgeBandDto,
  InventoryDashboardDepartmentDto,
  InventoryDashboardDto,
  InventoryDashboardMonthDto,
  InventoryDashboardStalledDto,
  InventoryDashboardStockPointDto,
  InventoryItemDto,
  PurchaseBudgetDto,
  StockCountSummaryDto,
};

/** Os meses que o "investido × vendido" oferece. */
export type DashboardMonths = 3 | 6 | 12;
