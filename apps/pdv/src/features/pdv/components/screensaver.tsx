import { Component, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePdvScreen } from "@/hooks/use-pdv-screen";
import { reportPdvError } from "@/lib/client-logger";
import { useScreensaverStore } from "@/stores/use-screensaver-store";
import { useIdleScreen } from "../hooks/use-idle-screen";
import { useScreenWakeLock } from "../hooks/use-screen-wake-lock";
import { useScreensaverBanners } from "../hooks/use-screensaver-banners";

/** Um erro no descanso apaga o descanso, e só ele: o caixa embaixo continua de pé. */
class ScreensaverBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error) {
    void reportPdvError(error, { origin: "[Front-PDV] Descanso de tela" });
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface SlidesProps {
  banners: string[];
  index: number;
}

/**
 * Os banners por cima de tudo, inclusive dos diálogos (que também vão por portal
 * para o `body`). Não recebe foco nem tem `role="dialog"`: o cursor fica onde
 * estava, e a troca automática de versão (`useAppUpdate`) não o confunde com algo
 * aberto.
 *
 * A imagem aparece **inteira**, e o que sobra da tela é preenchido por ela mesma,
 * desfocada: esticada até cobrir, uma janela mais larga ou mais quadrada que o
 * banner cortaria o texto e o QR Code do Pix.
 */
function ScreensaverSlides({ banners, index }: SlidesProps) {
  return createPortal(
    <div
      data-testid="screensaver"
      aria-hidden="true"
      className="pointer-events-auto fixed inset-0 z-[2147483647] cursor-none select-none overflow-hidden bg-black duration-500 animate-in fade-in"
    >
      {banners.map((src, position) => (
        <div
          key={src}
          data-current={position === index}
          className={`absolute inset-0 transition-opacity duration-1000 ${position === index ? "opacity-100" : "opacity-0"}`}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
          />
          <img src={src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
        </div>
      ))}
    </div>,
    document.body,
  );
}

function ScreensaverContent() {
  const { enabled, idleSeconds, bannerSeconds } = useScreensaverStore((state) => state.settings);
  // Só no balcão: o celular tem o bloqueio de tela dele, e lá o pedido para não
  // suspender gastaria a bateria no bolso.
  const allowed = usePdvScreen() === "desk" && enabled;
  const banners = useScreensaverBanners(allowed);
  const active = useIdleScreen({ enabled: allowed && banners.length > 0, idleMs: idleSeconds * 1000 });
  const [turn, setTurn] = useState(0);

  useScreenWakeLock(active);

  useEffect(() => {
    if (!active) return;
    const next = () => setTurn((current) => current + 1);
    const timer = setInterval(next, bannerSeconds * 1000);
    return () => {
      clearInterval(timer);
      // O próximo descanso começa no banner seguinte: num balcão movimentado,
      // interrompido a toda hora, só o primeiro apareceria.
      next();
    };
  }, [active, bannerSeconds]);

  if (!active) return null;
  return <ScreensaverSlides banners={banners} index={turn % banners.length} />;
}

/**
 * O descanso de tela do caixa (pedido do dono, 23/12/2026): parado o tempo das
 * Preferências, o PDV mostra os banners da loja, e volta na hora em que alguém
 * mexe.
 *
 * É irmão da tela do PDV, e não embrulho dela: nada do que está em andamento
 * desmonta quando os banners entram ou saem.
 */
export function Screensaver() {
  return (
    <ScreensaverBoundary>
      <ScreensaverContent />
    </ScreensaverBoundary>
  );
}
