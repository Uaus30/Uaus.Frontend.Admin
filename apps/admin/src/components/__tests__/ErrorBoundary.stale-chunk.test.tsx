// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import React, { Suspense } from "react";
import { CHUNK_RELOAD_STORAGE_KEY, setupChunkLoadErrorHandler } from "@workspace/ui";
import { ErrorBoundary } from "../ErrorBoundary";
import { reportClientError } from "../../lib/clientLogger";

vi.mock("../../lib/clientLogger", () => ({ reportClientError: vi.fn() }));

/** O que o Vite faz com o `import()` de uma rota cujo arquivo o deploy trocou. */
function lazyRouteWithStaleChunk(message: string) {
  return React.lazy<React.ComponentType>(() =>
    Promise.reject(new TypeError(message)).catch((error: unknown) => {
      const event = Object.assign(new Event("vite:preloadError", { cancelable: true }), { payload: error });
      window.dispatchEvent(event);
      if (!event.defaultPrevented) throw error;
      return undefined as never;
    }),
  );
}

/**
 * Sequência dos logs de produção 16847, 18299 e 18917 (10, 17 e 22/12/2026): a aba
 * de antes do deploy abre outra tela. Aqui nada do chunk-reload é dublado, porque o
 * defeito estava na combinação do ouvinte com a barreira, não em um dos dois.
 */
describe("ErrorBoundary com o arquivo da tela trocado pelo deploy", () => {
  let clock = Date.now();

  beforeAll(() => setupChunkLoadErrorHandler());

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    window.sessionStorage.clear();
    // Uma hora entre os testes: a recarga pedida no anterior já não conta como em andamento.
    clock += 60 * 60 * 1000;
    vi.useFakeTimers({ toFake: ["Date"], now: clock });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // O `location.reload` do jsdom não se dubla neste pool (vmForks); a marca no
  // sessionStorage é gravada no mesmo passo. Quantas vezes recarrega, o teste do
  // próprio chunk-reload confere.
  const reloadRequestedAt = () => window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);

  const renderRoute = (message: string) => {
    const Route = lazyRouteWithStaleChunk(message);
    render(
      <ErrorBoundary>
        <Suspense fallback={<div>Carregando</div>}>
          <Route />
        </Suspense>
      </ErrorBoundary>,
    );
  };

  it.each([
    ["Chrome", "Failed to fetch dynamically imported module: https://domain/assets/products.js"],
    ["Safari", "'text/html' is not a valid JavaScript MIME type."],
  ])("pede a recarga, sem tela de erro nem crash no log (%s)", async (_browser, message) => {
    renderRoute(message);

    expect(await screen.findByText("Recarregando a página")).toBeDefined();
    expect(screen.queryByText("Algo deu errado")).toBeNull();
    expect(reloadRequestedAt()).toBe(String(clock));
    expect(reportClientError).not.toHaveBeenCalled();
  });

  it("se a falha continua logo depois da recarga, mostra o erro e registra o motivo verdadeiro", async () => {
    const previousReload = String(clock - 2000);
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, previousReload);

    renderRoute("Failed to fetch dynamically imported module: https://domain/assets/products.js");

    expect(await screen.findByText("Algo deu errado")).toBeDefined();
    expect(reloadRequestedAt()).toBe(previousReload);
    expect(reportClientError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining("Failed to fetch dynamically imported") }),
      expect.objectContaining({ type: 4 }),
    );
  });
});
