import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeviceToken, readDeviceToken, saveDeviceToken } from "../device-token";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("código do aparelho", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("guarda por pesquisa", () => {
    const token = createDeviceToken();
    saveDeviceToken("grupo", token);
    expect(readDeviceToken("grupo")).toBe(token);
    expect(readDeviceToken("outra")).toBeNull();
  });

  it("valor estragado não é código", () => {
    localStorage.setItem("uaus-pesquisa-grupo", "undefined");
    expect(readDeviceToken("grupo")).toBeNull();
  });

  it("armazenamento bloqueado não quebra a tela", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(() => saveDeviceToken("grupo", createDeviceToken())).not.toThrow();
    expect(readDeviceToken("grupo")).toBeNull();
  });

  it("cria UUID v4 também em navegador sem randomUUID", () => {
    expect(createDeviceToken()).toMatch(UUID_V4);
    const original = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: original.getRandomValues.bind(original) });
    expect(createDeviceToken()).toMatch(UUID_V4);
  });
});
