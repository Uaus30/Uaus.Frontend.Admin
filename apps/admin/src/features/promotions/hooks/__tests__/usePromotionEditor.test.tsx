import React from "react";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useGetPromotionById: vi.fn(),
  useGetPromotionPreview: vi.fn(),
  useGetCompanySettings: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache e o resto vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetPromotionById: mocks.useGetPromotionById,
  useGetPromotionPreview: mocks.useGetPromotionPreview,
  useGetCompanySettings: mocks.useGetCompanySettings,
}));

const { usePromotionEditor } = await import("../usePromotionEditor");

function renderEditor(promotionId?: number) {
  const client = new QueryClient();
  return renderHook(() => usePromotionEditor(promotionId, vi.fn()), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}

describe("usePromotionEditor — produto vindo do menu do produto (20/12/2026)", () => {
  beforeEach(() => {
    mocks.useGetPromotionById.mockReturnValue({ data: undefined, isLoading: false });
    mocks.useGetPromotionPreview.mockReturnValue({ data: undefined, isFetching: false });
    mocks.useGetCompanySettings.mockReturnValue({ data: undefined });
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("o cadastro novo com ?produto= já nasce com o produto escolhido", () => {
    window.history.replaceState(null, "", "/marketing/promocoes/nova?produto=42&nome=Pote%20Redondo");

    const { result } = renderEditor();

    expect(result.current.form.productGroupId).toBe(42);
    expect(result.current.form.productGroupName).toBe("Pote Redondo");
  });

  it("sem o nome na URL, o seletor se completa com o nome que a prévia devolve", () => {
    window.history.replaceState(null, "", "/marketing/promocoes/nova?produto=42");
    mocks.useGetPromotionPreview.mockReturnValue({
      data: { productGroupName: "POTE REDONDO 500 ML", variations: [] },
      isFetching: false,
    });

    const { result } = renderEditor();

    expect(result.current.form.productGroupId).toBe(42);
    expect(result.current.form.productGroupName).toBe("POTE REDONDO 500 ML");
  });

  it("sem ?produto=, o cadastro novo nasce sem produto", () => {
    const { result } = renderEditor();

    expect(result.current.form.productGroupId).toBeNull();
    expect(result.current.form.productGroupName).toBe("");
  });

  it("id inválido na URL é ignorado", () => {
    window.history.replaceState(null, "", "/marketing/promocoes/nova?produto=abc");

    const { result } = renderEditor();

    expect(result.current.form.productGroupId).toBeNull();
  });

  it("no detalhe de uma promoção, o ?produto= não vale — manda a promoção da API", () => {
    window.history.replaceState(null, "", "/marketing/promocoes/9?produto=42&nome=Outro");

    const { result } = renderEditor(9);

    expect(result.current.form.productGroupId).toBeNull();
  });
});
