import { useEffect, useState } from "react";
import { SCREENSAVER_BANNERS, preloadBanner } from "../lib/screensaver-banners";

/** Espera para tentar de novo o banner que não carregou. */
const RETRY_MS = 60_000;

/**
 * Os banners que já estão carregados nesta máquina.
 *
 * O descanso só entra com o que está aqui: sem isso, uma imagem que não baixou
 * deixaria o caixa atrás de uma tela preta.
 */
export function useScreensaverBanners(enabled: boolean): string[] {
  const [banners, setBanners] = useState<string[]>([]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      const loaded = await Promise.all(SCREENSAVER_BANNERS.map(preloadBanner));
      if (cancelled) return;
      setBanners(SCREENSAVER_BANNERS.filter((_, index) => loaded[index]));
      if (loaded.includes(false)) retry = setTimeout(() => void load(), RETRY_MS);
    };
    void load();

    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [enabled]);

  return banners;
}
