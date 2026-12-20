import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "wouter";
import { hasRecentWrite } from "@workspace/api-client-react";
import {
  canReloadForUpdate,
  hasOpenOverlay,
  reloadForUpdate,
  UPDATE_CHECK_INTERVAL_MS,
  useToast,
} from "@workspace/ui";
import { fetchPublishedBuild } from "@/lib/published-build";
import { watchScreenActivity } from "@/lib/screen-activity";

/** Com versão nova na praça, de quanto em quanto tempo olha se a tela vagou. */
const FREE_CHECK_INTERVAL_MS = 5_000;

/** Quanto tempo depois da última gravação ela conta como terminada: um salvar encadeia várias. */
const WRITE_QUIET_MS = 5_000;

/**
 * Leva a aba aberta para a versão nova depois de um deploy (19/12/2026, tarefa 20
 * do dono).
 *
 * A cada minuto, com a aba à vista, confere o build publicado. Mudou:
 *
 * - **tela em que ninguém mexeu** recarrega na hora — ela volta igual;
 * - **tela em uso** só avisa (a faixa de `AppUpdateBanner`), e a troca acontece
 *   sozinha na próxima mudança de tela, que é quando não há o que perder.
 *
 * Recarregar direto, sem olhar, apagaria o cadastro pela metade de quem estivesse
 * digitando — e o deploy acontece no horário da loja.
 *
 * @param runningBuild O build desta aba (`RUNNING_BUILD`); `null` desliga tudo.
 * @returns `true` quando há versão nova esperando a vez.
 */
export function useAppUpdate(runningBuild: string | null): boolean {
  const queryClient = useQueryClient();
  const { parser } = useRouter();
  const { toasts } = useToast();
  const [available, setAvailable] = useState(false);

  // Recado na tela ("Produto salvo", um erro) também é motivo para esperar:
  // sumindo com ele, a pessoa não saberia se gravou.
  const hasToastRef = useRef(false);
  useEffect(() => {
    hasToastRef.current = toasts.some((item) => item.open);
  }, [toasts]);

  useEffect(() => {
    if (runningBuild === null) return;

    let outdated = false;
    let checking = false;
    let stopped = false;
    let lastCheck = 0;

    const isFree = () =>
      activity.isUntouched() &&
      !hasToastRef.current &&
      !hasOpenOverlay() &&
      queryClient.isMutating() === 0 &&
      // Quem salvou e já trocou de tela ainda pode ter foto subindo.
      !hasRecentWrite(WRITE_QUIET_MS) &&
      canReloadForUpdate();

    const check = async () => {
      if (checking || stopped) return;
      checking = true;
      lastCheck = Date.now();
      const published = await fetchPublishedBuild();
      checking = false;
      // Sem resposta não mexe: sem internet, recarregar trocaria a tela por erro.
      if (stopped || published === null) return;

      outdated = published !== runningBuild;
      setAvailable(outdated);
      if (outdated && isFree()) reloadForUpdate();
    };

    const activity = watchScreenActivity(parser, () => {
      if (outdated) void check();
    });

    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (outdated ? isFree() : Date.now() - lastCheck >= UPDATE_CHECK_INTERVAL_MS) void check();
    };

    const timer = setInterval(tick, FREE_CHECK_INTERVAL_MS);
    // Voltar para a aba é o momento mais provável de ela estar velha.
    document.addEventListener("visibilitychange", tick);

    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      activity.stop();
    };
  }, [parser, queryClient, runningBuild]);

  return available;
}
