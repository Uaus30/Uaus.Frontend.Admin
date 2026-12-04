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

const { useUausPlusLabels } = await import("../useStickerList");

/** Relâmpago de R$ 29,90 no grupo 41, valendo o dia todo de qualquer dia. */
const RELAMPAGO_NO_GRUPO_41 = {
  data: [
    {
      id: 7,
      productGroupId: 41,
      productGroupIds: [41],
      type: "Flash",
      discountType: "FinalPrice",
      discountValue: 29.9,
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
    price: 39.9,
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

const renderLabels = () => renderHook(() => useUausPlusLabels(), { wrapper: createWrapper() });

/** O HTML que foi para a aba, na última abertura. */
const folhaAberta = () => mocks.openPromotionBannerTab.mock.calls.at(-1)?.[0] as string;
const etiquetas = (html: string) => html.split('class="tag"').length - 1;

describe("useUausPlusLabels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mocks.useGetCurrentPromotions.mockReturnValue(RELAMPAGO_NO_GRUPO_41);
    mocks.openPromotionBannerTab.mockReturnValue(true);
  });

  it("o preço sem edição é o de TABELA, mesmo com a relâmpago no ar", () => {
    const { result } = renderLabels();

    act(() => result.current.addFromSearch(product(1, { productGroupId: 41 })));

    // A linha mostra a promoção (o preço de agora), mas o campo vem com o de tabela.
    expect(result.current.shelfOf(result.current.items[0]).price).toBe(29.9);
    expect(result.current.priceInputOf(result.current.items[0])).toBe("39,90");
  });

  it("imprime 'Uaus+' com o '+' verde e o preço de tabela quando o título fica em branco", () => {
    const { result } = renderLabels();

    act(() => result.current.addFromSearch(product(1, { productGroupId: 41 })));
    act(() => result.current.updateItem(0, { copies: 3 }));
    act(() => result.current.print());

    const html = folhaAberta();
    expect(mocks.openPromotionBannerTab).toHaveBeenCalledTimes(1);
    expect(etiquetas(html)).toBe(3);
    expect(html).toContain('<span class="tag-title">Uaus<span class="plus">+</span></span></div>');
    expect(html).toContain('<div class="tag-name" style="font-size:7.5pt;">PRODUTO 1</div>');
    expect(html).toContain(">39,</span>");
    expect(html).not.toContain(">29,</span>");
  });

  it("o título, o nome e o preço editados vão para o papel", () => {
    const { result } = renderLabels();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.updateItem(0, { priceInput: "19,99", name: "Copo Térmico" }));
    act(() => result.current.setTitle("Uaus+ Casa"));
    act(() => result.current.print());

    const html = folhaAberta();
    expect(html).toContain('<span class="tag-title">Uaus<span class="plus">+</span> Casa</span>');
    expect(html).toContain(">Copo Térmico</div>");
    expect(html).not.toContain("PRODUTO 1");
    expect(html).toContain(">19,</span>");
    expect(html).toContain(">99</span>");
  });

  it("as cópias vão até 99 — o mesmo produto de novo soma uma", () => {
    const { result } = renderLabels();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.updateItem(0, { copies: 98 }));
    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.addFromSearch(product(1)));

    expect(result.current.items[0].copies).toBe(99);
    expect(result.current.count).toBe(99);

    act(() => result.current.updateItem(0, { copies: 500 }));
    expect(result.current.count).toBe(99);
  });

  it("preço zero barra a impressão e o aviso fala em etiquetas", () => {
    const { result } = renderLabels();

    act(() => result.current.addFromSearch(product(1)));
    act(() => result.current.updateItem(0, { priceInput: "0" }));
    act(() => result.current.print());

    expect(mocks.openPromotionBannerTab).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Revise as etiquetas", variant: "destructive" }),
    );
  });
});
