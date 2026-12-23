import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createSaleReturn,
  getGetProductSalesQueryKey,
  getGetSaleDetailsQueryKey,
  getGetSalesQueryKey,
  getGetStoreCreditsQueryKey,
  undoSaleReturn,
  type SaleDto,
  type SaleReturnDto,
} from "@workspace/api-client-react";
import {
  describeApiError,
  describeReturnProblem,
  draftReturnItems,
  initialSaleReturnDraft,
  type SaleReturnDraft,
} from "@workspace/core";
import { useToast } from "@workspace/ui";

/** Relê o que a devolução muda: a venda, as listas e os vales. */
export function useSaleReturnRefresh(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all(
      [
        getGetSaleDetailsQueryKey(),
        getGetSalesQueryKey(),
        getGetProductSalesQueryKey(),
        getGetStoreCreditsQueryKey(),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  };
}

/** Preencher e gravar a devolução de uma venda. */
export function useSaleReturn(sale: SaleDto, onRegistered: (saleReturn: SaleReturnDto) => void) {
  const { toast } = useToast();
  const refresh = useSaleReturnRefresh();
  const items = sale.items ?? [];

  const [draft, setDraft] = useState<SaleReturnDraft>(() => initialSaleReturnDraft(items));
  const [saving, setSaving] = useState(false);
  // Uma chave por abertura: o segundo clique, ou o reenvio depois de um 504,
  // reconhece a devolução já gravada em vez de emitir outro vale.
  const [clientReference] = useState(() => crypto.randomUUID());
  const problem = describeReturnProblem(draft, items);

  async function submit() {
    if (problem || saving) return;
    setSaving(true);
    try {
      const saved = await createSaleReturn({
        saleId: sale.id,
        clientReference,
        notes: draft.notes.trim() || null,
        items: draftReturnItems(draft, items),
      });
      onRegistered(saved);
      await refresh();
    } catch (error) {
      toast({
        title: "Não foi possível registrar a devolução",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return { items, draft, setDraft, problem, saving, submit };
}

/** Desfazer uma devolução cujo vale ainda não foi usado. */
export function useUndoSaleReturn() {
  const { toast } = useToast();
  const refresh = useSaleReturnRefresh();
  const [undoing, setUndoing] = useState(false);

  async function undo(id: number) {
    if (undoing) return;
    setUndoing(true);
    try {
      await undoSaleReturn(id);
      await refresh();
      toast({
        title: "Devolução desfeita.",
        description: "O vale foi cancelado e o item voltou para a venda.",
      });
    } catch (error) {
      toast({
        title: "Não foi possível desfazer a devolução",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    } finally {
      setUndoing(false);
    }
  }

  return { undo, undoing };
}
