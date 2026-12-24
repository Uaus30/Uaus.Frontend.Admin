// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import {
  isChunkLoadError,
  reloadOnChunkLoadError,
  setupChunkLoadErrorHandler,
  CHUNK_RELOAD_STORAGE_KEY,
  CHUNK_RELOAD_INTERVAL_MS,
} from "../chunk-reload";

describe("chunk-reload", () => {
  const originalSessionStorage = window.sessionStorage;
  let mockStorage: Record<string, string> = {};
  const mockReload = vi.fn();

  // Uma hora entre um teste e outro: a recarga pedida no anterior já não conta como em andamento.
  let clock = Date.now();

  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage = {};
    clock += 60 * 60 * 1000;
    vi.useFakeTimers({ toFake: ["Date"], now: clock });

    Object.defineProperty(window, "sessionStorage", {
      value: {
        getItem: (key: string) => mockStorage[key] ?? null,
        setItem: (key: string, value: string) => {
          mockStorage[key] = value;
        },
        removeItem: (key: string) => {
          delete mockStorage[key];
        },
        clear: () => {
          mockStorage = {};
        },
      },
      writable: true,
    });

    Object.defineProperty(window, "location", {
      value: {
        ...window.location,
        reload: mockReload,
      },
      writable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, "sessionStorage", {
      value: originalSessionStorage,
      writable: true,
    });
  });

  describe("isChunkLoadError", () => {
    it("deve reconhecer erros de dynamic import do Chrome / Edge", () => {
      const err = new TypeError(
        "Failed to fetch dynamically imported module: https://uaus.com.br/assets/products-DiDOWw1y.js",
      );
      expect(isChunkLoadError(err)).toBe(true);
    });

    it("deve reconhecer erros de dynamic import do Safari / WebKit", () => {
      const err = new TypeError("Importing a module script failed.");
      expect(isChunkLoadError(err)).toBe(true);
    });

    it("deve reconhecer erros de dynamic import do Firefox", () => {
      const err = new Error("error loading dynamically imported module: https://domain/assets/file.js");
      expect(isChunkLoadError(err)).toBe(true);
    });

    it("deve reconhecer erros de Webpack/Rollup chunk load", () => {
      const err = new Error("Loading chunk 42 failed.");
      expect(isChunkLoadError(err)).toBe(true);
    });

    it("deve reconhecer erros de chunk CSS", () => {
      const err = new Error("Loading CSS chunk assets/style.css failed.");
      expect(isChunkLoadError(err)).toBe(true);
    });

    it("deve reconhecer o CSS que o Vite não conseguiu baixar", () => {
      expect(isChunkLoadError(new Error("Unable to preload CSS for /assets/products-a1b2.css"))).toBe(true);
    });

    it("deve retornar false para erros comuns que não são de chunk", () => {
      expect(isChunkLoadError(new Error("Cannot read property of undefined"))).toBe(false);
      expect(isChunkLoadError(new TypeError("Network request failed"))).toBe(false);
      expect(isChunkLoadError(null)).toBe(false);
      expect(isChunkLoadError(undefined)).toBe(false);
    });
  });

  describe("reloadOnChunkLoadError", () => {
    it("deve recarregar a página e gravar timestamp no sessionStorage quando não houver reload recente", () => {
      const result = reloadOnChunkLoadError();

      expect(result).toBe(true);
      expect(mockReload).toHaveBeenCalledTimes(1);
      expect(mockStorage[CHUNK_RELOAD_STORAGE_KEY]).toBeDefined();
    });

    it("não deve recarregar se o erro passado não for de chunk", () => {
      const err = new Error("Erro comum de validação");
      const result = reloadOnChunkLoadError(err);

      expect(result).toBe(false);
      expect(mockReload).not.toHaveBeenCalled();
    });

    it("deve recarregar se o erro passado for de chunk", () => {
      const err = new TypeError("Failed to fetch dynamically imported module");
      const result = reloadOnChunkLoadError(err);

      expect(result).toBe(true);
      expect(mockReload).toHaveBeenCalledTimes(1);
    });

    it("não deve recarregar em loop caso já tenha recarregado nos últimos segundos", () => {
      mockStorage[CHUNK_RELOAD_STORAGE_KEY] = String(Date.now() - 2000); // 2 segundos atrás

      const result = reloadOnChunkLoadError();

      expect(result).toBe(false);
      expect(mockReload).not.toHaveBeenCalled();
    });

    it("responde true, sem recarregar de novo, enquanto a recarga pedida por esta página está em andamento", () => {
      expect(reloadOnChunkLoadError()).toBe(true);
      expect(reloadOnChunkLoadError()).toBe(true);

      expect(mockReload).toHaveBeenCalledTimes(1);
    });

    it("volta a recarregar se a recarga pedida não aconteceu (cancelada no aviso de sair da página)", () => {
      reloadOnChunkLoadError();
      vi.setSystemTime(clock + CHUNK_RELOAD_INTERVAL_MS + 1000);

      expect(reloadOnChunkLoadError()).toBe(true);
      expect(mockReload).toHaveBeenCalledTimes(2);
    });

    it("sem armazenamento não recarrega nem lança: sem a trava, a falha que persiste viraria laço", () => {
      // "Bloquear todos os cookies" no Chrome: o simples acesso à propriedade já lança.
      Object.defineProperty(window, "sessionStorage", {
        get: () => {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
        configurable: true,
      });
      const err = new TypeError("Failed to fetch dynamically imported module");

      expect(reloadOnChunkLoadError(err)).toBe(false);
      expect(mockReload).not.toHaveBeenCalled();
    });

    it("com o armazenamento cheio não recarrega, porque a trava não foi gravada", () => {
      window.sessionStorage.setItem = () => {
        throw new DOMException("Quota exceeded.", "QuotaExceededError");
      };

      expect(reloadOnChunkLoadError()).toBe(false);
      expect(mockReload).not.toHaveBeenCalled();
    });

    it("deve permitir novo reload se a última tentativa for mais antiga que o intervalo limite", () => {
      mockStorage[CHUNK_RELOAD_STORAGE_KEY] = String(Date.now() - (CHUNK_RELOAD_INTERVAL_MS + 1000));

      const result = reloadOnChunkLoadError();

      expect(result).toBe(true);
      expect(mockReload).toHaveBeenCalledTimes(1);
    });
  });

  describe("setupChunkLoadErrorHandler", () => {
    beforeAll(() => setupChunkLoadErrorHandler());

    /** O `handlePreloadError` do Vite: só relança o erro se ninguém chamou `preventDefault`. */
    const handlePreloadError = (error: unknown) => {
      const event = Object.assign(new Event("vite:preloadError", { cancelable: true }), { payload: error });
      window.dispatchEvent(event);
      if (!event.defaultPrevented) throw error;
    };

    it("recarrega e deixa o erro seguir: engolido, o import resolve undefined e o React.lazy quebra", async () => {
      const error = new TypeError("Failed to fetch dynamically imported module: /assets/products-a1b2.js");

      await expect(Promise.reject(error).catch(handlePreloadError)).rejects.toBe(error);

      expect(mockReload).toHaveBeenCalledTimes(1);
      expect(isChunkLoadError(error) && reloadOnChunkLoadError(error)).toBe(true);
      expect(mockReload).toHaveBeenCalledTimes(1);
    });

    it("reconhece como chunk o que o Vite apontou, mesmo com texto que nenhuma regra conhece", async () => {
      // Safari, quando a Vercel devolve o index.html no lugar do arquivo que o deploy trocou.
      const error = new TypeError("'text/html' is not a valid JavaScript MIME type.");
      expect(isChunkLoadError(error)).toBe(false);

      await expect(Promise.reject(error).catch(handlePreloadError)).rejects.toBe(error);

      expect(isChunkLoadError(error)).toBe(true);
    });

    it("com a trava ligada não recarrega, e o erro verdadeiro chega a quem captura", async () => {
      mockStorage[CHUNK_RELOAD_STORAGE_KEY] = String(clock - 2000);
      const error = new TypeError("Failed to fetch dynamically imported module: /assets/products-a1b2.js");

      await expect(Promise.reject(error).catch(handlePreloadError)).rejects.toBe(error);

      expect(mockReload).not.toHaveBeenCalled();
      expect(reloadOnChunkLoadError(error)).toBe(false);
    });

    it("CSS que falhou recarrega sem derrubar a tela, porque o módulo dela ainda carrega", () => {
      const error = new Error("Unable to preload CSS for /assets/products-a1b2.css");

      expect(() => handlePreloadError(error)).not.toThrow();
      expect(mockReload).toHaveBeenCalledTimes(1);
    });
  });
});
