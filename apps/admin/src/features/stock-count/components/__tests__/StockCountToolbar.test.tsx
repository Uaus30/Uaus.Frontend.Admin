import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StockCountGroupSummaryDto } from "@workspace/api-client-react";
import { StockCountToolbar } from "../StockCountToolbar";

const resultado: StockCountGroupSummaryDto = {
  productGroupId: 12,
  name: "CANECA GATO",
  stock: 57,
  variationsWithStock: 2,
  stockCost: 120,
  upToDate: false,
  band: "NeverCounted",
  reason: "Nunca contado",
};

function renderToolbar(searchResults: StockCountGroupSummaryDto[]) {
  return render(
    <StockCountToolbar
      departments={[]}
      departmentId={null}
      onDepartmentChange={vi.fn()}
      searchTerm="caneca"
      onSearchChange={vi.fn()}
      searchResults={searchResults}
      isSearching={false}
      onPick={vi.fn()}
      scannerOpen={false}
      onScannerOpenChange={vi.fn()}
      onScan={vi.fn()}
    />,
  );
}

describe("StockCountToolbar — busca", () => {
  it("o resultado não mostra o saldo do sistema: a contagem é às cegas também na busca", () => {
    renderToolbar([resultado]);

    expect(screen.getByText("CANECA GATO")).toBeTruthy();
    expect(screen.getByText(/2 variações com saldo · Nunca contado/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/57/);
    expect(document.body.textContent).not.toMatch(/un\./);
  });

  it("uma variação só, no singular", () => {
    renderToolbar([
      { ...resultado, variationsWithStock: 1, upToDate: true, band: undefined, reason: undefined },
    ]);

    expect(screen.getByText(/1 variação com saldo · em dia/)).toBeTruthy();
  });
});
