import { useCallback } from "react";
import { STOCK_WRITE_OFF_REASON_LABEL } from "@workspace/api-client-react";
import { describeApiError } from "@workspace/core";
import { useToast } from "@workspace/ui";
import { useOfflinePdv } from "@/hooks/use-offline-pdv";
import { LocalStockError } from "@/services/sales.service";
import { registerWriteOff, type WriteOffItemInput } from "@/services/stock-write-off.service";

export interface WriteOffSubmission {
  /** Enum `StockWriteOffReason`: Consumo, Perda ou Doação. */
  reason: number;
  items: WriteOffItemInput[];
  notes: string;
  /** Chave de idempotência, reutilizada pelo chamador em toda retentativa. */
  clientReference: string;
  /** Chamado depois de uma baixa gravada no servidor (não na fila offline). */
  onRegistered?: () => void | Promise<void>;
}

/**
 * A gravação da baixa de estoque e os avisos dela, para as duas portas: o
 * diálogo do menu (`useStockWriteOffDraft`) e a baixa pelo carrinho
 * (`useCartWriteOff`, 06/12/2026).
 *
 * Um caminho só porque a baixa é a mesma nas duas: grava no servidor com
 * conexão e na fila local sem ela, e o operador lê os mesmos avisos. Copiado,
 * o texto do "estoque insuficiente na base local" já divergiria na primeira
 * correção.
 *
 * `submit` devolve `true` quando a baixa foi registrada (no servidor ou na
 * fila); com `false` o aviso já foi dado e o rascunho deve ficar como está.
 */
export function useWriteOffSubmit() {
  const { toast } = useToast();
  // Sem sessão: a baixa não pertence a turno nenhum, e passar uma sessão aqui só
  // acionaria o download de snapshot que é responsabilidade da tela principal.
  const { online, hasLocalDatabase, refreshCounts } = useOfflinePdv(null);

  const submit = useCallback(
    async ({ reason, items, notes, clientReference, onRegistered }: WriteOffSubmission) => {
      if (!online && !hasLocalDatabase) {
        toast({
          title: "Base local indisponível",
          description:
            "O PDV nunca baixou a base local neste navegador e não pode registrar a baixa offline. Aguarde a conexão voltar.",
          variant: "destructive",
          duration: 8000,
        });
        return false;
      }

      try {
        const saved = await registerWriteOff({ reason, items, notes }, { offline: !online, clientReference });

        await refreshCounts();
        // Uma baixa que ficou na fila não mudou nada no servidor; recarregar dali
        // só geraria requisição condenada a falhar.
        if (!saved.offline) await onRegistered?.();

        toast({
          title: saved.offline ? "Baixa registrada offline" : "Baixa registrada",
          description: saved.offline
            ? `${saved.totalQuantity} unidade(s) baixadas por ${STOCK_WRITE_OFF_REASON_LABEL[reason]}. Sobe para o servidor quando a conexão voltar.`
            : `${saved.totalQuantity} unidade(s) baixadas por ${STOCK_WRITE_OFF_REASON_LABEL[reason]}.`,
          duration: saved.offline ? 6000 : 3000,
          className: saved.offline
            ? "bg-amber-500 text-amber-950 border-none"
            : "bg-emerald-500 text-white border-none",
        });
        return true;
      } catch (error) {
        // A conferência da base local recusou. A mesma regra vale no servidor, e
        // deixar passar só adiaria o "não" para a sincronização.
        if (error instanceof LocalStockError) {
          toast({
            title: "Estoque insuficiente na base local",
            description: error.shortages
              .map((item) => `${item.productName}: pedido ${item.requested}, disponível ${item.available}`)
              .join(" · "),
            variant: "destructive",
            duration: 8000,
          });
          return false;
        }

        toast({
          title: "Não foi possível registrar a baixa",
          description: describeApiError(error),
          error,
          variant: "destructive",
          duration: 6000,
        });
        return false;
      }
    },
    [hasLocalDatabase, online, refreshCounts, toast],
  );

  return { online, submit };
}
