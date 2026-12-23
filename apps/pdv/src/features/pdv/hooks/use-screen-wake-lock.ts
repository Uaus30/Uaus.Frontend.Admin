import { useEffect } from "react";

/**
 * Enquanto `active`, pede ao sistema para não apagar a tela nem suspender o
 * computador — o mesmo pedido que o navegador faz ao tocar um vídeo.
 *
 * É só um pedido: navegador antigo, página sem HTTPS ou bateria fraca o recusam, e
 * aí vale a configuração de energia do computador. Bloquear a tela à mão ou
 * fechar a tampa continuam funcionando.
 */
export function useScreenWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;

    let finished = false;
    let lock: WakeLockSentinel | null = null;

    navigator.wakeLock
      .request("screen")
      .then((granted) => {
        lock = granted;
        // O operador voltou antes de a resposta chegar: devolve na hora.
        if (finished) return granted.release();
      })
      .catch(() => undefined);

    return () => {
      finished = true;
      lock?.release().catch(() => undefined);
    };
  }, [active]);
}
