import React from "react";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductPdvSearchDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  searchPdvProducts: vi.fn(),
  useGetCurrentPromotions: vi.fn(),
  openPromotionBannerTab: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; enums e helpers vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  searchPdvProducts: mocks.searchPdvProducts,
  useGetCurrentPromotions: mocks.useGetCurrentPromotions,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

// A folha é a de verdade — o teste confere o que sai no papel; só a abertura da
// aba (window.open) é dublada.
vi.mock("@/lib/promotion-banner-sheet", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/promotion-banner-sheet")>()),
  openPromotionBannerTab: mocks.openPromotionBannerTab,
}));

const { usePromotionalBanners, PRINT_GUARD_MS } = await import("../usePromotionalBanners");

/** Sem promoção nenhuma. Referência ÚNICA: o React Query devolve dado estável. */
const SEM_PROMOCOES = { data: [] };

/** Relâmpago de R$ 9,90 no grupo 41, valendo o dia todo de qualquer dia. */
const RELAMPAGO_NO_GRUPO_41 = {
  data: [
    {
      id: 7,
      productGroupId: 41,
      productGroupIds: [41],
      type: "Flash",
      discountType: "FinalPrice",
      discountValue: 9.9,
      validFrom: "2000-01-01T00:00:00",
      validUntil: "2999-12-31T23:59:59",
    },
  ],
};

function product(id: number, patch?: Partial<ProductPdvSearchDto>): ProductPdvSearchDto {
  return {
    id,
    name: `PRODUTO ${id}`,
    barcode: `789000000000${id}`,
    price: 12.5,
    stock: 5,
    ...patch,
  } as ProductPdvSearchDto;
}

const createWrapper = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

const renderBanners = () => renderHook(() => usePromotionalBanners(), { wrapper: createWrapper() });

/** O HTML que foi para a aba, na última abertura. */
const folhaAberta = () => mocks.openPromotionBannerTab.mock.calls.at(-1)?.[0] as string;

describe("usePromotionalBanners", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mocks.useGetCurrentPromotions.mockReturnValue(SEM_PROMOCOES);
    mocks.openPromotionBannerTab.mockReturnValue(true);
  });

  it("qualquer produto entra, o mesmo de novo soma cópia, e o '+' esvazia a busca", () => {
    const { result } = renderBanners();

    act(() => result.current.setSearch("copo"));
    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.addFromSearch(product(2)));

    expect(result.current.items.map((item) => [item.productId, item.copies])).toEqual([
      [1, 2],
      [2, 1],
    ]);
    expect(result.current.bannerCount).toBe(3);
    expect(result.current.search).toBe("");
  });

  it("o preço segue a promoção de agora enquanto ninguém o edita, e o editado fica", () => {
    const { result, rerender } = renderBanners();

    act(() => result.current.addFromSearch(product(1, { productGroupId: 41 })));
    act(() => result.current.addFromSearch(product(2, { productGroupId: 41 })));
    expect(result.current.priceInputOf(result.current.items[0])).toBe("12,50");

    // A relâmpago começou com a lista aberta.
    mocks.useGetCurrentPromotions.mockReturnValue(RELAMPAGO_NO_GRUPO_41);
    rerender();
    act(() => result.current.updateItem(1, { priceInput: "8,00" }));

    expect(result.current.priceInputOf(result.current.items[0])).toBe("9,90");
    expect(result.current.priceInputOf(result.current.items[1])).toBe("8,00");
  });

  it("imprime a folha com o título, o nome do papel e o preço de agora", () => {
    mocks.useGetCurrentPromotions.mockReturnValue(RELAMPAGO_NO_GRUPO_41);
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1, { productGroupId: 41, name: "COPO [ORIGINAL]" })));
    act(() => result.current.updateItem(0, { name: "Copo Americano", copies: 2 }));
    act(() => result.current.setTitle("Oferta"));
    act(() => result.current.print());

    const html = folhaAberta();
    expect(mocks.openPromotionBannerTab).toHaveBeenCalledTimes(1);
    expect(html.split('class="banner"').length - 1).toBe(2);
    expect(html).toContain(">Oferta</div>");
    expect(html).toContain("Copo Americano");
    expect(html).not.toContain("COPO [ORIGINAL]");
    expect(html).toContain('<span style="font-size:140pt;">9</span>');
    expect(html).toContain('<span style="font-size:70pt;">,90</span>');
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("título em branco sai 'PROMOÇÃO'", () => {
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.print());

    expect(folhaAberta()).toContain(">PROMOÇÃO</div>");
  });

  it("preço vazio ou zero barra a impressão e diz qual banner revisar", () => {
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.addFromSearch(product(2)));
    act(() => result.current.updateItem(1, { priceInput: "" }));
    act(() => result.current.print());

    expect(mocks.openPromotionBannerTab).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Revise os banners", variant: "destructive" }),
    );
    expect(mocks.toast.mock.calls[0][0].description).toContain("PRODUTO 2");
  });

  it("o duplo clique abre UMA aba; passada a janela, imprime de novo", () => {
    vi.useFakeTimers();
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1)));
    act(() => {
      result.current.print();
      result.current.print();
    });
    expect(mocks.openPromotionBannerTab).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(PRINT_GUARD_MS);
    act(() => result.current.print());
    expect(mocks.openPromotionBannerTab).toHaveBeenCalledTimes(2);
  });

  it("aba bloqueada pelo navegador avisa, e o próximo clique tenta de novo na hora", () => {
    mocks.openPromotionBannerTab.mockReturnValueOnce(false);
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.print());
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "O navegador bloqueou a aba da impressão" }),
    );

    act(() => result.current.print());
    expect(mocks.openPromotionBannerTab).toHaveBeenCalledTimes(2);
  });

  it("lista vazia não abre nada", () => {
    const { result } = renderBanners();

    act(() => result.current.print());

    expect(mocks.openPromotionBannerTab).not.toHaveBeenCalled();
  });

  it("Limpar zera a lista e o título", () => {
    const { result } = renderBanners();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.setTitle("Só hoje"));
    act(() => result.current.clear());

    expect(result.current.items).toEqual([]);
    expect(result.current.title).toBe("");
  });

  describe("câmera", () => {
    it("o código exato entra, e ler de novo soma uma cópia no aviso", async () => {
      mocks.searchPdvProducts.mockResolvedValue([product(1)]);
      const { result } = renderBanners();

      await act(async () => {
        await result.current.addByBarcode("7890000000001");
      });
      let outcome;
      await act(async () => {
        outcome = await result.current.addByBarcode("7890000000001");
      });

      expect(outcome).toEqual({ kind: "added", name: "PRODUTO 1", copies: 2 });
      expect(result.current.items).toHaveLength(1);
      expect(mocks.toast).toHaveBeenLastCalledWith(
        expect.objectContaining({ description: "PRODUTO 1 — agora com 2 cópias na lista." }),
      );
    });

    it("código de ninguém não entra; de mais de um vai para a busca", async () => {
      mocks.searchPdvProducts.mockResolvedValueOnce([product(1, { barcode: "123" })]);
      const { result } = renderBanners();

      let semDono;
      await act(async () => {
        semDono = await result.current.addByBarcode("999");
      });
      expect(semDono).toEqual({ kind: "not-found", code: "999" });

      mocks.searchPdvProducts.mockResolvedValueOnce([
        product(1, { barcode: "555" }),
        product(2, { barcode: "555" }),
      ]);
      let ambiguo;
      await act(async () => {
        ambiguo = await result.current.addByBarcode("555");
      });

      expect(ambiguo).toEqual({ kind: "ambiguous", code: "555" });
      expect(result.current.search).toBe("555");
      expect(result.current.items).toEqual([]);
    });
  });
});
