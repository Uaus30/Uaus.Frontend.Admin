// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SCREENSAVER_SETTINGS,
  readScreensaverSettings,
  useScreensaverStore,
} from "./use-screensaver-store";

describe("preferências do descanso de tela", () => {
  beforeEach(() => {
    localStorage.clear();
    useScreensaverStore.setState({ settings: DEFAULT_SCREENSAVER_SETTINGS });
  });

  it("nasce ligado, com 60 segundos de espera e 10 por banner", () => {
    expect(readScreensaverSettings()).toEqual({ enabled: true, idleSeconds: 60, bannerSeconds: 10 });
  });

  it("guarda o que mudou e devolve na próxima abertura", () => {
    useScreensaverStore.getState().update({ enabled: false, idleSeconds: 120 });

    expect(readScreensaverSettings()).toEqual({ enabled: false, idleSeconds: 120, bannerSeconds: 10 });
  });

  it.each([
    [0, 10],
    [-5, 10],
    [99_999, 3600],
    [45.4, 45],
  ])("traz o tempo %s para dentro dos limites: %s", (typed, saved) => {
    useScreensaverStore.getState().update({ idleSeconds: typed });
    expect(useScreensaverStore.getState().settings.idleSeconds).toBe(saved);
  });

  it("número inválido mantém o que valia", () => {
    useScreensaverStore.getState().update({ bannerSeconds: 20 });
    useScreensaverStore.getState().update({ bannerSeconds: Number.NaN });
    expect(useScreensaverStore.getState().settings.bannerSeconds).toBe(20);
  });

  it.each(["{quebrado", "7", "null", "[]", '{"idleSeconds":"x","enabled":3}'])(
    "valor corrompido (%s) vira o padrão",
    (stored) => {
      localStorage.setItem("pdv-screensaver", stored);
      expect(readScreensaverSettings()).toEqual(DEFAULT_SCREENSAVER_SETTINGS);
    },
  );
});
