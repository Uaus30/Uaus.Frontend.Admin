import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import type { CatalogItemDto, CatalogSelectionDto } from "@workspace/api-client-react";
import type { PieceRequest, PieceResult } from "@/features/marketing-catalog/lib/buildPiece";

/**
 * O catálogo aberto pela "Sugestão inteligente" (25/12/2026): o produto dela sai na peça,
 * na configuração em que a tela abre.
 */

const mocks = vi.hoisted(() => ({
  buildPiece: vi.fn(),
  selection: vi.fn(),
  draw: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => {
  const original = await importOriginal<typeof import("@workspace/api-client-react")>();
  const { useQuery } = await import("@tanstack/react-query");
  return {
    ...original,
    drawCatalog: mocks.draw,
    getCatalogSelection: mocks.selection,
    useGetCatalogSelection: (ids: number[]) =>
      useQuery({
        queryKey: ["selection", ids],
        queryFn: () => mocks.selection(ids),
        enabled: ids.length > 0,
      }),
    useGetCatalogThemes: () =>
      useQuery({
        queryKey: ["themes"],
        queryFn: async () => [
          { theme: "General", products: 40, productsWithLargePhoto: 30 },
          { theme: "UausPlus", products: 12, productsWithLargePhoto: 12 },
        ],
      }),
  };
});

vi.mock("@/features/marketing-catalog/lib/buildPiece", () => ({
  buildPiece: mocks.buildPiece,
  preloadPiece: vi.fn(),
}));

const { default: MarketingCatalogPage } = await import("../marketing-catalog");

function item(id: number, isUausPlus = false): CatalogItemDto {
  return {
    role: "New",
    isUausPlus,
    product: {
      productGroupId: id,
      name: `PRODUTO ${id}`,
      price: 10,
      hasVariations: false,
      categoryName: "Cozinha",
      imageUrl: `https://bucket.exemplo/${id}.jpg`,
      // Vazias também na Uaus+: o card traz as etiquetas de uma variação só.
      tags: [],
    },
  };
}

const jpeg = new Blob(["jpeg"], { type: "image/jpeg" });
const buildFrom = async (request: PieceRequest): Promise<PieceResult> => ({
  blob: jpeg,
  pages: [jpeg],
  products: request.candidates.slice(0, request.count),
});

const allowed = (isUausPlus = false): CatalogSelectionDto => ({
  items: [item(7, isUausPlus)],
  unavailable: [],
});

async function openPage(path: string) {
  const { hook, searchHook } = memoryLocation({ path });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Router hook={hook} searchHook={searchHook}>
        {children}
      </Router>
    </QueryClientProvider>
  );
  render(<MarketingCatalogPage />, { wrapper });
  await waitFor(() => expect(screen.getByLabelText("Tema").textContent).toContain("produtos"));
}

const FROM_TIP = "/marketing/catalogo?produto=7&nome=PRODUTO+7";
const generateButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Gerar banner" });
const generate = () => act(async () => void fireEvent.click(generateButton()));
const printed = () =>
  (mocks.buildPiece.mock.calls.at(-1)![0] as PieceRequest).candidates.map((p) => p.productGroupId);

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:peca");
  URL.revokeObjectURL = vi.fn();
  mocks.selection.mockResolvedValue(allowed());
  mocks.draw.mockResolvedValue({
    seed: 1,
    items: [1, 2, 3, 4, 5, 6, 8, 9].map((id) => item(id)),
    reserves: [item(20)],
  });
  mocks.buildPiece.mockImplementation(buildFrom);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("catálogo aberto pela sugestão", () => {
  it("gera com o produto em primeiro, e sorteia só os outros oito", async () => {
    await openPage(FROM_TIP);
    await waitFor(() => expect(generateButton().disabled).toBe(false));

    await generate();

    expect(mocks.draw).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ theme: 1, count: 8, excludeGroupIds: [7] }),
    );
    expect(printed()).toEqual([7, 1, 2, 3, 4, 5, 6, 8, 9, 20]);
    expect(await screen.findByText("Produtos neste banner (9)")).toBeTruthy();
  });

  it("produto da Uaus+ abre no tema dela: os outros dizem Máximo 30 no cabeçalho", async () => {
    mocks.selection.mockResolvedValue(allowed(true));
    await openPage(FROM_TIP);
    await waitFor(() => expect(screen.getByLabelText("Tema").textContent).toContain("Uaus+"));

    await generate();

    expect(mocks.draw).toHaveBeenCalledWith(expect.objectContaining({ theme: 11 }));
    expect(printed()[0]).toBe(7);
  });

  it("quem não pode entrar trava o gerar com o motivo, e o x libera sem ele", async () => {
    mocks.selection.mockResolvedValue({
      items: [],
      unavailable: [{ productGroupId: 7, reason: "NotOnSite" }],
    });
    await openPage(FROM_TIP);

    expect((await screen.findByRole("alert")).textContent).toContain("não pode entrar: fora do site");
    expect(generateButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Tirar PRODUTO 7" }));
    await generate();

    expect(screen.queryByText("PRODUTO 7")).toBeNull();
    expect(mocks.draw).toHaveBeenCalledWith(
      expect.objectContaining({ count: 9, excludeGroupIds: undefined }),
    );
    expect(printed()).not.toContain(7);
  });

  it("vendeu a última depois que a tela abriu: a peça não sai sem ele", async () => {
    await openPage(FROM_TIP);
    await waitFor(() => expect(generateButton().disabled).toBe(false));
    mocks.selection.mockResolvedValue({
      items: [],
      unavailable: [{ productGroupId: 7, reason: "OutOfStock" }],
    });

    await generate();

    expect(mocks.buildPiece).not.toHaveBeenCalled();
    expect(screen.getAllByText(/PRODUTO 7 não pode entrar: sem saldo/).length).toBeGreaterThan(0);
  });

  it("a foto dele não carregou: avisa, em vez de pôr a reserva no lugar calado", async () => {
    mocks.buildPiece.mockImplementation((request: PieceRequest) =>
      buildFrom({ ...request, candidates: request.candidates.slice(1) }),
    );
    await openPage(FROM_TIP);
    await waitFor(() => expect(generateButton().disabled).toBe(false));

    await generate();

    expect(screen.getAllByText(/A foto de PRODUTO 7 não carregou/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Produtos neste banner/)).toBeNull();
  });

  it("aberto pelo menu, o sorteio é o de sempre", async () => {
    await openPage("/marketing/catalogo");
    await generate();

    expect(screen.queryByText("Sugestão inteligente")).toBeNull();
    expect(mocks.selection).not.toHaveBeenCalled();
    expect(mocks.draw).toHaveBeenCalledWith(expect.objectContaining({ count: 9 }));
  });
});
