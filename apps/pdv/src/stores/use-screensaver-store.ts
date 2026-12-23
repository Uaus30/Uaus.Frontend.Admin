import { create } from "zustand";

/**
 * As preferências do descanso de tela (23/12/2026). São da máquina, como o tema:
 * ficam no `localStorage` do caixa e valem para quem sentar nele.
 */
export interface ScreensaverSettings {
  enabled: boolean;
  /** Segundos sem mexer no PDV até os banners entrarem. */
  idleSeconds: number;
  /** Segundos que cada banner fica na tela. */
  bannerSeconds: number;
}

/** Os limites de cada tempo, em segundos. */
export const SCREENSAVER_LIMITS = {
  idleSeconds: { min: 10, max: 3600 },
  bannerSeconds: { min: 3, max: 600 },
} as const;

export const DEFAULT_SCREENSAVER_SETTINGS: ScreensaverSettings = {
  enabled: true,
  idleSeconds: 60,
  bannerSeconds: 10,
};

const STORAGE_KEY = "pdv-screensaver";

/** Traz o tempo para dentro dos limites; o que não é número vira o valor de reserva. */
function clampSeconds(field: keyof typeof SCREENSAVER_LIMITS, value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const { min, max } = SCREENSAVER_LIMITS[field];
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Monta uma configuração válida: campo ausente ou estragado fica com o de `base`. */
function sanitize(input: Partial<ScreensaverSettings>, base: ScreensaverSettings): ScreensaverSettings {
  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : base.enabled,
    idleSeconds: clampSeconds("idleSeconds", input.idleSeconds, base.idleSeconds),
    bannerSeconds: clampSeconds("bannerSeconds", input.bannerSeconds, base.bannerSeconds),
  };
}

/** Lê o que está guardado. Valor corrompido é descartado, nunca impede o PDV de abrir. */
export function readScreensaverSettings(): ScreensaverSettings {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_SCREENSAVER_SETTINGS;
    return sanitize(parsed, DEFAULT_SCREENSAVER_SETTINGS);
  } catch {
    return DEFAULT_SCREENSAVER_SETTINGS;
  }
}

interface ScreensaverState {
  settings: ScreensaverSettings;
  /** Muda e guarda na hora. Tempo fora dos limites é trazido para dentro deles. */
  update: (changes: Partial<ScreensaverSettings>) => void;
}

export const useScreensaverStore = create<ScreensaverState>((set, get) => ({
  settings: readScreensaverSettings(),
  update: (changes) => {
    const settings = sanitize(changes, get().settings);
    set({ settings });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Sem espaço para gravar, vale até fechar o PDV.
    }
  },
}));
