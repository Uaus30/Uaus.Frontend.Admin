import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { findDraftShortages, toWriteOffItems, totalDraftQuantity } from "@/lib/write-off-draft";
import { newClientReference } from "@/services/sales.service";
import { usePdvStore } from "@/stores/use-pdv-store";
import { cartToWriteOffDraft, describeLeftOut } from "../lib/cart-write-off";
import { useWriteOffSubmit } from "./use-write-off-submit";

export interface UseCartWriteOffParams {
  /** Chamado depois de a baixa ser registrada e o carrinho, esvaziado. */
  onDone?: () => void;
}

/**
 * A baixa pelo carrinho (06/12/2026): o que estava no carrinho sai do estoque
 * como Consumo, Perda ou Doação, em vez de virar venda.
 *
 * Pedido do dono para o caso de todo dia — o operador já bipou o produto e só
 * então lembra que não é venda. Antes ele precisava cancelar a venda, abrir a
 * Baixa de Estoque no menu e bipar tudo de novo.
 *
 * - **Motivo sem padrão:** nenhum vem marcado, e o confirmar espera a escolha.
 *   Com Consumo pré-marcado, perda e doação acabariam registradas como consumo.
 * - **Só os produtos e as quantidades** vão para a baixa. Desconto, cupom,
 *   cliente e prêmio somem com o carrinho; o prêmio não é gasto.
 * - **A chave de idempotência é a da venda em andamento**
 *   (`ensureSaleClientReference`): ela vive o mesmo tanto que o carrinho, então
 *   um reenvio depois de um 504 reconhece a baixa já gravada, e o carrinho
 *   esvaziado (venda nova) ganha chave nova.
 * - **Grava pelo mesmo caminho da baixa do menu** (`useWriteOffSubmit`),
 *   inclusive sem internet.
 */
export function useCartWriteOff({ onDone }: UseCartWriteOffParams = {}) {
  const queryClient = useQueryClient();
  const { online, submit } = useWriteOffSubmit();

  const items = usePdvStore((state) => state.items);
  const consumer = usePdvStore((state) => state.consumer);
  const coupon = usePdvStore((state) => state.coupon);
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const hasStoreCredit = usePdvStore((state) => state.storeCredits.length > 0);

  const [reason, setReason] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const lines = useMemo(() => cartToWriteOffDraft(items), [items]);
  const shortages = findDraftShortages(lines);
  const leftOut = describeLeftOut({ consumer, coupon, globalDiscount, items, hasStoreCredit });

  /** Esquece o motivo e a observação: a próxima baixa começa sem escolha. */
  const reset = useCallback(() => {
    setReason(null);
    setNotes("");
  }, []);

  const canConfirm = reason !== null && lines.length > 0 && shortages.length === 0 && !saving;

  const confirm = useCallback(async () => {
    if (reason === null || lines.length === 0 || shortages.length > 0 || saving) return;

    setSaving(true);
    try {
      const { ensureSaleClientReference } = usePdvStore.getState();
      const registered = await submit({
        reason,
        items: toWriteOffItems(lines),
        notes,
        clientReference: ensureSaleClientReference(newClientReference),
        onRegistered: () => queryClient.invalidateQueries({ queryKey: ["pdv-products"] }),
      });
      if (!registered) return;

      // O carrinho vira baixa: sai como a venda abandonada sai, levando cupom,
      // cliente e a chave junto.
      usePdvStore.getState().cancelSale();
      reset();
      onDone?.();
    } finally {
      setSaving(false);
    }
  }, [lines, notes, onDone, queryClient, reason, reset, saving, shortages.length, submit]);

  return {
    online,
    /** O carrinho agrupado por produto, com o saldo conhecido de cada um. */
    lines,
    totalQuantity: totalDraftQuantity(lines),
    shortages,
    /** O aviso do que o carrinho tinha e a baixa não leva, ou `null`. */
    leftOut,
    reason,
    setReason,
    notes,
    setNotes,
    saving,
    canConfirm,
    confirm,
    reset,
  };
}
