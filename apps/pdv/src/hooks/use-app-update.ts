import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { hasOpenOverlay, reloadForUpdate, UPDATE_CHECK_INTERVAL_MS } from "@workspace/ui";
import { useAppUpdateStore } from "@/stores/use-app-update-store";
import { useOfflineStore } from "@/stores/use-offline-store";
import { usePdvStore } from "@/stores/use-pdv-store";

/** Quanto tempo sem tecla nem toque para o balcão contar como parado. */
export const IDLE_MS = 30_000;

/** De quanto em quanto tempo o caixa olha se está parado. */
const TICK_MS = 5_000;

/** O cursor está num campo com algo escrito? No PDV ele mora na busca, quase sempre vazia. */
function isTyping(): boolean {
  const field = document.activeElement;
  return (
    (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.value.trim() !== ""
  );
}

/** Entre um cliente e outro: carrinho vazio, nada aberto, com internet e sem nada subindo. */
function isCounterFree(): boolean {
  const { online, connectionChecked, syncing, refreshingSnapshot } = useOfflineStore.getState();

  return (
    usePdvStore.getState().items.length === 0 &&
    connectionChecked &&
    online &&
    !syncing &&
    !refreshingSnapshot &&
    !hasOpenOverlay() &&
    !isTyping()
  );
}

/**
 * Troca o caixa para a versão nova no intervalo entre dois clientes (19/12/2026,
 * tarefa 20 do dono). Usar **uma única vez**, na raiz.
 *
 * Até ali a versão nova só entrava na próxima abertura do PDV — e o caixa fica
 * aberto o dia inteiro. A regra de nunca recarregar no meio do atendimento
 * continua: só com o balcão parado há 30 segundos e o carrinho vazio.
 *
 * **Também só PROCURA versão nova com o balcão parado.** Achar já instala, e a
 * instalação apaga da máquina os arquivos da versão anterior; no meio de uma
 * venda, o que ainda não tinha sido carregado (o leitor pela câmera, por exemplo)
 * deixaria de abrir até o recarregamento.
 */
export function useAppUpdate(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    let lastUse = Date.now();
    // A abertura já procura sozinha (o navegador confere o service worker).
    let lastCheck = Date.now();

    const use = () => {
      lastUse = Date.now();
    };

    const tick = () => {
      if (Date.now() - lastUse < IDLE_MS || !isCounterFree() || queryClient.isMutating() > 0) return;

      const { ready, registration } = useAppUpdateStore.getState();
      if (ready) {
        reloadForUpdate();
        return;
      }

      if (registration && Date.now() - lastCheck >= UPDATE_CHECK_INTERVAL_MS) {
        lastCheck = Date.now();
        // Sem rede no meio do caminho: a próxima volta tenta de novo.
        registration.update().catch(() => undefined);
      }
    };

    window.addEventListener("pointerdown", use, true);
    window.addEventListener("keydown", use, true);
    const timer = setInterval(tick, TICK_MS);

    return () => {
      window.removeEventListener("pointerdown", use, true);
      window.removeEventListener("keydown", use, true);
      clearInterval(timer);
    };
  }, [queryClient]);
}
