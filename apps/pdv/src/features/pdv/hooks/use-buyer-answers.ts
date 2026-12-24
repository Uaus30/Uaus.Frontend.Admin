import { useState } from "react";
import { create } from "zustand";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetSaleDetailsQueryKey,
  getSearchPdvSalesQueryKey,
  saleBuyerAnswers,
  updateSaleBuyerAnswers,
  type SaleDto,
} from "@workspace/api-client-react";
import {
  buyerAnswersChanges,
  buyerAnswersProblem,
  describeApiError,
  type BuyerAnswers,
} from "@workspace/core";
import { useToast } from "@workspace/ui";
import { invalidatePeriodSales } from "@/hooks/use-cash-register";

/** A tela "Corrigir respostas" de uma venda, aberta pelo histórico. */
export const useBuyerAnswersDialog = create<{
  sale: SaleDto | null;
  open: boolean;
  /** Conta as aberturas: cada uma começa do que está gravado. */
  seq: number;
  show: (sale: SaleDto) => void;
  close: () => void;
}>((set) => ({
  sale: null,
  open: false,
  seq: 0,
  show: (sale) => set((state) => ({ sale, open: true, seq: state.seq + 1 })),
  close: () => set({ open: false }),
}));

/**
 * Corrigir "primeira compra?" e "quem comprou?" de uma venda já finalizada (pedido
 * do dono, 23/12/2026: o operador tocou na opção errada e não havia como voltar).
 *
 * Vale para a venda de qualquer operador e de qualquer dia: não mexe em dinheiro
 * nem em estoque. Precisa de internet, como o resto do histórico.
 */
export function useBuyerAnswers(sale: SaleDto, onSaved: () => void) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [recorded] = useState<BuyerAnswers>(() => saleBuyerAnswers(sale));
  const [answers, setAnswers] = useState<BuyerAnswers>(recorded);
  const [saving, setSaving] = useState(false);

  const hasCustomer = Boolean(sale.customerId);
  const changes = buyerAnswersChanges(recorded, answers, hasCustomer);
  const problem = buyerAnswersProblem(changes);

  const submit = async () => {
    if (!changes || problem || saving) return;
    setSaving(true);
    try {
      await updateSaleBuyerAnswers(sale.id, changes);
      onSaved();
      toast({ title: "Respostas corrigidas", description: `Venda #${sale.id}.` });
      // O Desempenho conta as respostas a partir das vendas do turno e do dia.
      await invalidatePeriodSales(queryClient);
      for (const queryKey of [getSearchPdvSalesQueryKey(), getGetSaleDetailsQueryKey()]) {
        await queryClient.invalidateQueries({ queryKey });
      }
    } catch (error) {
      toast({
        title: "Não foi possível corrigir as respostas",
        description: describeApiError(error, "Confira a internet e tente de novo."),
        error,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return { answers, setAnswers, hasCustomer, problem, canSave: changes !== null && !problem, saving, submit };
}
