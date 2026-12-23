import { useState } from "react";
import {
  createSaleReturn,
  enumCode,
  undoSaleReturn,
  type SaleDto,
  type SaleReturnDto,
} from "@workspace/api-client-react";
import {
  describeApiError,
  describeReturnProblem,
  draftReturnItems,
  initialSaleReturnDraft,
  SALE_RETURN_DESTINATION,
  type SaleReturnDraft,
} from "@workspace/core";
import { useToast } from "@workspace/ui";
import { consumeLocalStock, restoreLocalStock } from "@/offline";
import { newClientReference } from "@/services/sales.service";
import { useExchangeRefresh } from "./use-store-credit";

export interface UseSaleReturnParams {
  sale: SaleDto;
  onRegistered: (saleReturn: SaleReturnDto) => void;
  /** Recarrega o histórico do dia. */
  onChanged: () => Promise<void> | void;
}

/** A devolução de uma venda pelo balcão: preencher, gravar e desfazer. */
export function useSaleReturn({ sale, onRegistered, onChanged }: UseSaleReturnParams) {
  const { toast } = useToast();
  const refresh = useExchangeRefresh();
  const items = sale.items ?? [];

  const [draft, setDraft] = useState<SaleReturnDraft>(() => initialSaleReturnDraft(items));
  const [saving, setSaving] = useState(false);
  // Uma chave por abertura da tela: o segundo clique, ou o reenvio depois de um
  // 504, reconhece a devolução já gravada em vez de emitir outro vale.
  const [clientReference] = useState(newClientReference);

  const problem = describeReturnProblem(draft, items);

  const submit = async () => {
    if (problem || saving) return;
    const returned = draftReturnItems(draft, items);
    setSaving(true);
    try {
      const saved = await createSaleReturn({
        saleId: sale.id,
        clientReference,
        notes: draft.notes.trim() || null,
        items: returned,
      });

      // O servidor devolveu o estoque dele; a base local acompanha, senão a venda
      // offline recusaria a peça que voltou para a prateleira.
      const back = returned.filter((item) => item.destination === SALE_RETURN_DESTINATION.Stock);
      await restoreLocalStock(
        back.map((item) => ({
          productId: items.find((line) => line.id === item.saleItemId)?.productId ?? 0,
          quantity: item.quantity,
        })),
      ).catch(() => undefined);

      onRegistered(saved);
      await refresh();
      await onChanged();
    } catch (error) {
      toast({
        title: "Não foi possível registrar a devolução",
        description: describeApiError(error),
        error,
        variant: "destructive",
        duration: 8000,
      });
    } finally {
      setSaving(false);
    }
  };

  const undo = async (id: number) => {
    if (saving) return;
    setSaving(true);
    try {
      await undoSaleReturn(id, "Desfeita no PDV");

      // A peça saiu do estoque de novo. Sem isto a base local ficaria com uma unidade a
      // mais, e a venda sem internet dela seria recusada na sincronização.
      const undone = sale.returns?.find((entry) => entry.id === id);
      await consumeLocalStock(
        (undone?.items ?? [])
          .filter(
            (item) => enumCode(item.destination, SALE_RETURN_DESTINATION) === SALE_RETURN_DESTINATION.Stock,
          )
          .map((item) => ({ productId: item.productId, quantity: item.quantity })),
      ).catch(() => undefined);

      toast({
        title: "Devolução desfeita",
        description: "O vale foi cancelado e o item voltou para a venda.",
      });
      await refresh();
      await onChanged();
    } catch (error) {
      toast({
        title: "Não foi possível desfazer",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return { items, draft, setDraft, problem, saving, submit, undo };
}
