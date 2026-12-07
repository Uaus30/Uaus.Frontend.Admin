import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { AppLayout } from "../layout";

const mocks = vi.hoisted(() => ({
  useGetMe: vi.fn(),
  useLogout: vi.fn(),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetMe: mocks.useGetMe,
  useLogout: mocks.useLogout,
}));

describe("AppLayout header version", () => {
  beforeEach(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    vi.stubEnv("VITE_APP_VERSION", "1.8.9");
    vi.stubEnv("VITE_BUILD_TIME", "2026-08-22T15:45:12Z");

    mocks.useGetMe.mockReturnValue({
      data: {
        id: 1,
        name: "Administrador",
      },
      isLoading: false,
    });

    mocks.useLogout.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  afterEach(() => {
    // Com o pool `vmForks` o `process.env` é do processo, e não do arquivo: a
    // versão dublada aqui chegaria aos arquivos seguintes do mesmo worker.
    vi.unstubAllEnvs();
  });

  it("renderiza a versão e a data de atualização formatadas no cabeçalho", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AppLayout>
          <div>Conteúdo Principal</div>
        </AppLayout>
      </QueryClientProvider>,
    );

    const versionBlock = screen.getByTestId("header-version");
    expect(versionBlock).toBeDefined();
    expect(versionBlock.textContent).toContain("Versão 1.8.9");
    expect(versionBlock.textContent).toContain("Atualizado em 22/08/2026 às 12:45:12");
  });

  it("em rota comum o layout segue a altura do pai, e não 100svh (06/10/2026)", () => {
    // Com 100svh o layout estourava a raiz pela altura das faixas do topo (a de
    // ambiente em dev, a de "sem conexão" em produção), e o fim da tela — o
    // rodapé fixo do detalhe de produto — ficava cortado.
    const { hook } = memoryLocation({ path: "/produtos" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <Router hook={hook}>
          <AppLayout>
            <div>Conteúdo Principal</div>
          </AppLayout>
        </Router>
      </QueryClientProvider>,
    );

    const wrapper = container.querySelector<HTMLElement>('[data-slot="sidebar-wrapper"]');
    expect(wrapper?.className).toContain("h-full");
    expect(wrapper?.className).toContain("min-h-0");
  });

  describe("no celular", () => {
    const larguraOriginal = window.innerWidth;

    beforeEach(() => {
      // O `useIsMobile` do kit lê a largura da janela: abaixo de 768 o menu é gaveta.
      Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 375 });
    });

    afterEach(() => {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        writable: true,
        value: larguraOriginal,
      });
    });

    it("fecha a gaveta do menu quando o endereço muda", () => {
      const { hook, navigate } = memoryLocation({ path: "/inicio" });
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });

      render(
        <QueryClientProvider client={queryClient}>
          <Router hook={hook}>
            <AppLayout>
              <div>Conteúdo Principal</div>
            </AppLayout>
          </Router>
        </QueryClientProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
      expect(screen.getByRole("dialog")).toBeTruthy();

      // Qualquer troca de endereço — item do menu, atalho da Início, voltar.
      act(() => navigate("/produtos"));

      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
