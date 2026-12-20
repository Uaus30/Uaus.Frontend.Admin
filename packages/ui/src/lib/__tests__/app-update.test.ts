// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canReloadForUpdate,
  hasOpenOverlay,
  reloadForUpdate,
  UPDATE_RELOAD_INTERVAL_MS,
  UPDATE_RELOAD_STORAGE_KEY,
} from "../app-update";

describe("app-update", () => {
  const reload = vi.fn();
  const originalLocation = window.location;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T10:00:00Z"));
    reload.mockClear();
    window.sessionStorage.clear();
    Object.defineProperty(window, "location", { value: { reload }, writable: true, configurable: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    Object.defineProperty(window, "location", {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  it("recarrega uma vez e segura a segunda por 10 minutos, para não entrar em laço", () => {
    expect(reloadForUpdate()).toBe(true);
    expect(reloadForUpdate()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(UPDATE_RELOAD_INTERVAL_MS);

    expect(reloadForUpdate()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("valor corrompido na trava não prende a aba na versão velha", () => {
    window.sessionStorage.setItem(UPDATE_RELOAD_STORAGE_KEY, "abc");

    expect(canReloadForUpdate()).toBe(true);
  });

  it("sem conseguir gravar a trava, não recarrega: seria um laço sem freio", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    expect(reloadForUpdate()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each(["dialog", "alertdialog", "menu", "listbox"])("%s aberto conta como tela ocupada", (role) => {
    expect(hasOpenOverlay()).toBe(false);

    document.body.innerHTML = `<div role="${role}"></div>`;

    expect(hasOpenOverlay()).toBe(true);
  });
});
