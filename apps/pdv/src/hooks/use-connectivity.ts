import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getAuthSession } from "@workspace/api-client-react";
import { watchConnectivity, type QueueSyncOutcome } from "@/offline";
import { useOfflineStore } from "@/stores/use-offline-store";

/** Espera depois da primeira rodada que falhou com a API de pé; dobra a cada falha seguida. */
const RETRY_BASE_MS = 15_000;

/** Teto da espera: o servidor que volta depois de horas não pode deixar a venda esperando outras tantas. */
const RETRY_MAX_MS = 5 * 60_000;

/** Quantos movimentos a rodada resolveu, contando os que o servidor recusou. */
function countSettled({ sales, writeOffs }: QueueSyncOutcome): number {
  return sales.created + sales.duplicated + sales.rejected + writeOffs.sent + writeOffs.rejected;
}

/**
 * useConnectivity
 *
 * Liga o monitor de conexão ao estado do app. Deve ser usado **uma única vez**,
 * na raiz — duas instâncias sondariam a API em dobro.
 *
 * Responsabilidades:
 * - Manter `online` atualizado no store, sondando a API (não só `navigator.onLine`).
 * - Em toda sondagem que dá online — inclusive a primeira: sincronizar as filas
 *   locais (vendas e baixas de estoque) e só então recarregar as consultas em
 *   cache, para o histórico já refletir o que acabou de subir.
 *
 * A primeira sondagem conta de propósito: se o PDV abre já online com fila de
 * uma queda anterior (queda de energia com a internet de volta antes do reboot,
 * F5, crash do navegador), não haverá "reconexão" para disparar a subida — sem
 * este gatilho as vendas ficariam presas no navegador o turno inteiro. E o
 * `syncNow` já é no-op com a fila vazia, então a abertura normal não paga nada
 * além de uma contagem no IndexedDB.
 *
 * As seguintes contam pelo mesmo motivo (26/12/2026): a venda que cai na fila por
 * uma falha de segundos não muda o estado da conexão, e a rodada que falha logo
 * depois de a internet voltar também não. Antes, as duas esperavam o PDV ser
 * reaberto.
 *
 * Três coisas seguram a rodada automática — nunca o botão "Sincronizar" nem o
 * fechamento do caixa:
 * - **sem sessão**, o servidor recusaria tudo com 401; a rodada volta depois do login;
 * - **falhas seguidas** com a API de pé (um 500, por exemplo) espaçam as
 *   tentativas, senão cada sondagem geraria um erro no log do servidor;
 * - o que `shouldHold` disser.
 *
 * @param shouldHold Responde, a cada sondagem, se a fila deve esperar a próxima.
 *   Precisa ter identidade estável.
 */
export function useConnectivity(shouldHold?: () => boolean) {
  const queryClient = useQueryClient();
  const setOnline = useOfflineStore((state) => state.setOnline);
  const syncNow = useOfflineStore((state) => state.syncNow);
  const refreshCounts = useOfflineStore((state) => state.refreshCounts);

  useEffect(() => {
    let failures = 0;
    let retryAt = 0;

    const drainQueues = async () => {
      if (Date.now() < retryAt || !getAuthSession() || shouldHold?.()) return;

      // A falha é contada ANTES de enviar: a rodada que lança também espaça a
      // próxima, e a sondagem que chega com esta ainda em voo não abre outra.
      failures += 1;
      retryAt = Date.now() + Math.min(RETRY_BASE_MS * 2 ** (failures - 1), RETRY_MAX_MS);

      const outcome = await syncNow();
      if (outcome && countSettled(outcome) === 0) return;

      failures = 0;
      retryAt = 0;

      // Só invalida o cache quando algo mudou no servidor: invalidar a cada
      // sondagem recarregaria o histórico sem motivo. A baixa de estoque entra
      // na conta porque ela também mexe no saldo dos produtos.
      if (outcome && outcome.sales.created + outcome.writeOffs.sent > 0) {
        void queryClient.invalidateQueries();
      }
    };

    void refreshCounts();

    return watchConnectivity((online) => {
      setOnline(online);

      if (!online) {
        // A conexão caiu de verdade: na volta, a primeira rodada sai na hora.
        failures = 0;
        retryAt = 0;
        return;
      }

      void drainQueues();
    });
  }, [queryClient, refreshCounts, setOnline, shouldHold, syncNow]);
}
