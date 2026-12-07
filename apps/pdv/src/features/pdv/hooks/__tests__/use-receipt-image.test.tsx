import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReceiptData } from "@workspace/receipt";

const mocks = vi.hoisted(() => ({ render: vi.fn() }));

vi.mock("@workspace/receipt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/receipt")>()),
  renderReceiptImage: mocks.render,
}));

const { useReceiptImage, RECEIPT_IMAGE_LOGO_URL } = await import("../use-receipt-image");

function receipt(saleId: number): ReceiptData {
  return { saleId, createdAt: "2026-12-06T10:00:00", items: [], payments: [], total: 10 };
}

/** Promessa que o teste resolve quando quiser: a ordem de chegada importa aqui. */
function deferred() {
  let resolve: (blob: Blob) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<Blob>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("useReceiptImage", () => {
  let urls = 0;

  beforeEach(() => {
    urls = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++urls}`);
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => vi.clearAllMocks());

  it("sem comprovante, nada a montar", () => {
    const { result } = renderHook(() => useReceiptImage(null));
    expect(result.current.status).toBe("idle");
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("monta com a logo do app e a fonte do PDV, e entrega a prévia", async () => {
    const first = deferred();
    mocks.render.mockReturnValue(first.promise);
    const sale = receipt(1);
    const { result } = renderHook(() => useReceiptImage(sale));

    expect(result.current.status).toBe("loading");
    expect(mocks.render).toHaveBeenCalledWith(sale, {
      logoUrl: RECEIPT_IMAGE_LOGO_URL,
      fontFamily: "Outfit",
    });

    const blob = new Blob(["png"]);
    await act(async () => first.resolve(blob));
    expect(result.current).toEqual({ status: "ready", blob, url: "blob:1" });
  });

  it("trocou o comprovante: volta a montar, sem mostrar a imagem da venda anterior, e solta a anterior", async () => {
    mocks.render.mockResolvedValueOnce(new Blob(["a"]));
    const later = deferred();
    mocks.render.mockReturnValueOnce(later.promise);
    const { result, rerender } = renderHook(({ sale }) => useReceiptImage(sale), {
      initialProps: { sale: receipt(1) },
    });
    await act(async () => {});
    expect(result.current.url).toBe("blob:1");

    rerender({ sale: receipt(2) });

    expect(result.current.status).toBe("loading");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });

  it("a resposta atrasada da venda anterior não toma o lugar da atual", async () => {
    const slow = deferred();
    mocks.render.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(new Blob(["b"]));
    const { result, rerender } = renderHook(({ sale }) => useReceiptImage(sale), {
      initialProps: { sale: receipt(1) },
    });

    rerender({ sale: receipt(2) });
    await act(async () => {});
    await act(async () => slow.resolve(new Blob(["a"])));

    expect(result.current.status).toBe("ready");
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("falhou ao desenhar: erro, para o diálogo cair no texto", async () => {
    mocks.render.mockRejectedValue(new Error("sem canvas"));
    const sale = receipt(1);
    const { result } = renderHook(() => useReceiptImage(sale));

    await act(async () => {});
    expect(result.current.status).toBe("error");
  });

  it("fechou: solta a imagem da memória", async () => {
    mocks.render.mockResolvedValue(new Blob(["a"]));
    const sale = receipt(1);
    const { unmount } = renderHook(() => useReceiptImage(sale));
    await act(async () => {});

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });
});
