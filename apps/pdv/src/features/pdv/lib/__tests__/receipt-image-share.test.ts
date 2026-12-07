// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { planShareActions, receiptImageFileName, shareImage } from "../receipt-image-share";

describe("planShareActions", () => {
  const base = { desk: false, ready: true, canShare: true, canCopy: true };

  it("celular: a folha de compartilhar em destaque, e o plano B embaixo", () => {
    expect(planShareActions(base)).toEqual(["share", "download", "text"]);
  });

  it("celular sem a folha de compartilhar: copia, como no computador", () => {
    expect(planShareActions({ ...base, canShare: false })).toEqual(["copy", "download", "text"]);
  });

  it("computador: copiar e abrir a conversa, mesmo com a folha do Windows disponível", () => {
    expect(planShareActions({ ...base, desk: true })).toEqual(["copy", "download", "text"]);
  });

  it("navegador que não copia imagem: baixar vira o primeiro", () => {
    expect(planShareActions({ ...base, desk: true, canCopy: false })).toEqual(["download", "text"]);
  });

  it("imagem que não montou: só o texto", () => {
    expect(planShareActions({ ...base, ready: false })).toEqual(["text"]);
  });
});

describe("receiptImageFileName", () => {
  it("o número da venda no nome, sem caractere que o sistema de arquivos recuse", () => {
    expect(receiptImageFileName(2582)).toBe("comprovante-venda-2582.png");
    expect(receiptImageFileName("OFF-3/a")).toBe("comprovante-venda-OFF-3a.png");
  });
});

describe("shareImage", () => {
  const file = new File(["png"], "comprovante-venda-1.png", { type: "image/png" });

  afterEach(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true, writable: true });
  });

  function stubShare(impl: () => Promise<void>) {
    Object.defineProperty(navigator, "share", { value: vi.fn(impl), configurable: true, writable: true });
  }

  it("mandou: verdadeiro", async () => {
    stubShare(() => Promise.resolve());
    await expect(shareImage(file)).resolves.toBe(true);
  });

  it("o operador desistiu da folha: falso, sem erro", async () => {
    stubShare(() => Promise.reject(new DOMException("cancelou", "AbortError")));
    await expect(shareImage(file)).resolves.toBe(false);
  });

  it("falha de verdade sobe, para o diálogo avisar", async () => {
    stubShare(() => Promise.reject(new DOMException("bloqueado", "NotAllowedError")));
    await expect(shareImage(file)).rejects.toThrow("bloqueado");
  });
});
