import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// O wouter é quem faz `pushState` e `replaceState` avisarem o `window`.
import "wouter";

const mocks = vi.hoisted(() => ({
  fetchPublishedBuild: vi.fn<() => Promise<string | null>>(),
  reloadForUpdate: vi.fn(() => true),
  toasts: [] as { open: boolean }[],
  hasRecentWrite: vi.fn(() => false),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  hasRecentWrite: mocks.hasRecentWrite,
}));

vi.mock("@/lib/published-build", () => ({
  RUNNING_BUILD: null,
  fetchPublishedBuild: mocks.fetchPublishedBuild,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  canReloadForUpdate: () => true,
  reloadForUpdate: mocks.reloadForUpdate,
  useToast: () => ({ toasts: mocks.toasts }),
}));

const { useAppUpdate } = await import("../use-app-update");

function renderUpdate(runningBuild: string | null = "a@1") {
  const client = new QueryClient();
  return renderHook(() => useAppUpdate(runningBuild), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

/** Deixa o relógio correr e as consultas terminarem. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const touch = () => window.dispatchEvent(new Event("pointerdown"));

describe("useAppUpdate (admin)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.toasts = [];
    mocks.hasRecentWrite.mockReturnValue(false);
    mocks.fetchPublishedBuild.mockResolvedValue("b@2");
    window.history.replaceState(null, "", "/produtos");
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("tela em que ninguém mexeu recarrega sozinha", async () => {
    renderUpdate();

    await advance(5_000);

    expect(mocks.reloadForUpdate).toHaveBeenCalled();
  });

  it("mesmo build, ou resposta nenhuma, não faz nada", async () => {
    mocks.fetchPublishedBuild.mockResolvedValue("a@1");
    const { result } = renderUpdate();
    await advance(70_000);

    mocks.fetchPublishedBuild.mockResolvedValue(null);
    await advance(70_000);

    expect(result.current).toBe(false);
    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();
  });

  it("tela em uso só avisa, e a troca vem na mudança de tela", async () => {
    const { result } = renderUpdate();
    touch();

    await advance(10 * 60_000);
    expect(result.current).toBe(true);
    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();

    window.history.pushState(null, "", "/estoque/compras");
    await advance(0);
    expect(mocks.reloadForUpdate).toHaveBeenCalledTimes(1);
  });

  it.each([
    // O produto novo ganha o id no meio do salvar, com as fotos ainda por enviar.
    ["o cadastro novo que ganhou o id", "/produtos", "/produtos/39/detalhes"],
    // A listagem guarda filtro, busca e página por baixo do detalhe.
    ["o detalhe que fecha e volta para a lista", "/produtos/39/detalhes", "/produtos"],
    ["a promoção aberta pela lista", "/marketing/promocoes", "/marketing/promocoes/7"],
  ])("%s continua sendo a mesma tela, em uso", async (_, from, to) => {
    window.history.replaceState(null, "", from);
    renderUpdate();
    touch();
    await advance(5_000);

    window.history.replaceState(null, "", to);
    await advance(60_000);

    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();
  });

  it("espera a gravação que continuou depois de a pessoa trocar de tela", async () => {
    renderUpdate();
    touch();
    await advance(5_000);

    mocks.hasRecentWrite.mockReturnValue(true);
    window.history.pushState(null, "", "/estoque/compras");
    await advance(30_000);
    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();

    mocks.hasRecentWrite.mockReturnValue(false);
    await advance(5_000);
    expect(mocks.reloadForUpdate).toHaveBeenCalled();
  });

  it("endereço com instrução (?aba=...) não é recarregado: a tela a lê uma vez só", async () => {
    renderUpdate();
    touch();
    await advance(5_000);

    window.history.pushState(null, "", "/estoque/compras?novo=39");
    window.history.replaceState(null, "", "/estoque/compras");
    await advance(60_000);

    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();
  });

  it("espera o diálogo fechar e o recado sair da tela", async () => {
    document.body.innerHTML = '<div role="alertdialog"></div>';
    mocks.toasts = [{ open: true }];
    const { rerender } = renderUpdate();
    await advance(30_000);
    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();

    document.body.innerHTML = "";
    await advance(30_000);
    expect(mocks.reloadForUpdate).not.toHaveBeenCalled();

    mocks.toasts = [];
    rerender();
    await advance(5_000);
    expect(mocks.reloadForUpdate).toHaveBeenCalled();
  });

  it("fora do build publicado fica desligado", async () => {
    renderUpdate(null);

    await advance(10 * 60_000);

    expect(mocks.fetchPublishedBuild).not.toHaveBeenCalled();
  });
});
