import { create } from "zustand";
import type { ReceiptData } from "@workspace/receipt";

/** O comprovante à espera de ser mandado, e para quem. */
export interface ReceiptShareRequest {
  receipt: ReceiptData;
  /** Telefone do cliente da venda, quando o carrinho tinha um. */
  customerPhone: string | null;
}

interface ReceiptShareState {
  /** O último pedido. Fica depois de fechar, para a saída animada não piscar vazia. */
  request: ReceiptShareRequest | null;
  open: boolean;
  /** Conta os pedidos: remonta o conteúdo, e a imagem de um não vaza para o outro. */
  seq: number;
  show: (receipt: ReceiptData, customerPhone?: string | null) => void;
  close: () => void;
}

/**
 * O comprovante que vai ser compartilhado (07/10/2026; imagem em 06/12/2026).
 *
 * Store, e não estado de um componente: quem pede o comprovante são três
 * lugares (a tela de encerramento, a reimpressão do histórico no celular e o
 * `useReceiptPrinter`), e o diálogo que mostra é um só, montado em
 * `PdvDialogs` — o mesmo desenho da tela de encerramento (`useSaleClosing`).
 */
export const useReceiptShare = create<ReceiptShareState>((set) => ({
  request: null,
  open: false,
  seq: 0,
  show: (receipt, customerPhone = null) =>
    set((state) => ({ request: { receipt, customerPhone }, open: true, seq: state.seq + 1 })),
  close: () => set({ open: false }),
}));
