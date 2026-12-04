import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductPerformanceItemDto, ProductPerformanceListDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  getProductPerformanceList: vi.fn(),
  getLatestProductPerformanceList: vi.fn(),
  exportPerformanceToXlsx: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; o resto do api-client é o de verdade.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  getProductPerformanceList: mocks.getProductPerformanceList,
  getLatestProductPerformanceList: mocks.getLatestProductPerformanceList,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

// Só a escrita do arquivo é dublada: o ExcelJS e o clique no link não têm o que
// provar aqui. Os nomes das listas continuam vindo do módulo de verdade.
vi.mock("../../lib/export-performance", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../lib/export-performance")>()),
  exportPerformanceToXlsx: mocks.exportPerformanceToXlsx,
}));

import { usePerformanceExport } from "../usePerformanceExport";

const ITEM = { productId: 4, productName: "CHAPEU PESCADOR" } as ProductPerformanceItemDto;

const LISTA: ProductPerformanceListDto = {
  startDate: "2026-09-05T00:00:00",
  endDate: "2026-12-03T00:00:00",
  periodDays: 90,
  snapshotAt: "2026-12-03T19:00:00",
  list: "Stalled",
  products: [ITEM, { ...ITEM, productId: 5 }],
};

const APURACAO = { usaApuracao: true, startDate: "2026-09-05", endDate: "2026-12-03" };
const AO_VIVO = { usaApuracao: false, startDate: "2026-11-04", endDate: "2026-12-03" };

describe("usePerformanceExport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getLatestProductPerformanceList.mockResolvedValue(LISTA);
    mocks.getProductPerformanceList.mockResolvedValue({ ...LISTA, snapshotAt: null, periodDays: 30 });
    mocks.exportPerformanceToXlsx.mockResolvedValue(undefined);
  });

  it("no período padrão a planilha sai da MESMA apuração da tela, inteira", async () => {
    const { result } = renderHook(() => usePerformanceExport(APURACAO));

    await act(() => result.current.exportList("Stalled"));

    // Misturar as origens faria a planilha discordar da tela que a gerou — o
    // saldo de ontem às 19h de um lado, o de agora do outro.
    expect(mocks.getLatestProductPerformanceList).toHaveBeenCalledWith("Stalled");
    expect(mocks.getProductPerformanceList).not.toHaveBeenCalled();
    expect(mocks.exportPerformanceToXlsx).toHaveBeenCalledWith(
      LISTA,
      expect.stringMatching(/^desempenho-parados-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Planilha gerada", description: "2 produto(s) exportado(s)." }),
    );
    expect(result.current.exporting).toBeNull();
  });

  it("em outro período calcula ao vivo com as datas da tela", async () => {
    const { result } = renderHook(() => usePerformanceExport(AO_VIVO));

    await act(() => result.current.exportList("Worst"));

    expect(mocks.getProductPerformanceList).toHaveBeenCalledWith("Worst", {
      startDate: "2026-11-04",
      endDate: "2026-12-03",
    });
    expect(mocks.getLatestProductPerformanceList).not.toHaveBeenCalled();
    expect(mocks.exportPerformanceToXlsx).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringMatching(/^desempenho-vendem-mal-/),
    );
  });

  it("enquanto gera, só a lista pedida fica em espera", async () => {
    let soltar: (lista: ProductPerformanceListDto) => void = () => undefined;
    mocks.getLatestProductPerformanceList.mockReturnValue(new Promise((resolve) => (soltar = resolve)));
    const { result } = renderHook(() => usePerformanceExport(APURACAO));

    let pendente: Promise<void> = Promise.resolve();
    act(() => {
      pendente = result.current.exportList("Best");
    });
    expect(result.current.exporting).toBe("Best");

    await act(async () => {
      soltar(LISTA);
      await pendente;
    });
    expect(result.current.exporting).toBeNull();
  });

  it("lista vazia avisa em vez de baixar uma planilha em branco", async () => {
    mocks.getLatestProductPerformanceList.mockResolvedValue({ ...LISTA, products: [] });
    const { result } = renderHook(() => usePerformanceExport(APURACAO));

    await act(() => result.current.exportList("Best"));

    expect(mocks.exportPerformanceToXlsx).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Nada para exportar" }));
    expect(result.current.exporting).toBeNull();
  });

  it("erro da API vira aviso e devolve o botão", async () => {
    mocks.getLatestProductPerformanceList.mockRejectedValue(new Error("boom"));
    const { result } = renderHook(() => usePerformanceExport(APURACAO));

    await act(() => result.current.exportList("Worst"));

    expect(mocks.exportPerformanceToXlsx).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Erro ao exportar", variant: "destructive" }),
    );
    expect(result.current.exporting).toBeNull();
  });
});
