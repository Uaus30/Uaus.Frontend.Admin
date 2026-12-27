import { create } from "zustand";
import type { LoyaltySaleOutcomeDto } from "@workspace/api-client-react";
import type { ReceiptData } from "@workspace/receipt";
import type { SaleVoucher } from "../lib/cart-reminders";

/** Quanto a tela aberta segura o envio automático da fila (ver `isClosingQueuedSale`). */
const QUEUED_PROFILE_GRACE_MS = 60_000;

/** O cliente da venda que acabou, como a tela de encerramento o trata. */
export interface ClosedSaleCustomer {
  /** Nulo no cadastro feito sem internet: o ID só nasce quando a venda subir. */
  id: number | null;
  name: string;
  /** Telefone do cadastro: o comprovante compartilhado abre a conversa com ele. */
  phone: string | null;
}

/** A venda que acabou de ser gravada, com o que a tela de encerramento mostra. */
export interface ClosedSale {
  /** O comprovante, para imprimir ou compartilhar pela tela. */
  receipt: ReceiptData;
  /** O ID do banco, ou `OFF-n` na venda que ficou na fila. */
  receiptNumber: number | string;
  total: number;
  /** Troco do dinheiro; zero quando não houve. */
  change: number;
  /** A venda ficou na fila local e sobe quando a conexão voltar. */
  offline: boolean;
  /**
   * A chave da venda na fila: o perfil marcado de olho numa venda que ficou sem
   * internet vai no corpo dela, achada por aqui (06/12/2026). Nula na reedição.
   */
  clientReference: string | null;
  /** Reedição de uma venda antiga, e não uma venda nova. */
  reedition: boolean;
  /** Cliente do programa (cadastrado, ou cadastrado agora sem internet); nulo sem cliente. */
  customer: ClosedSaleCustomer | null;
  /** O que a venda fez no cartão fidelidade; nulo sem cliente, sem programa ou na fila. */
  loyalty: LoyaltySaleOutcomeDto | null;
  /**
   * O vale de volta que a venda ganhou (06/12/2026): a campanha que está
   * valendo, com a compra a partir do mínimo dela. Nulo sem campanha com vale,
   * abaixo do mínimo e na reedição.
   */
  voucher: SaleVoucher | null;
  /** O vale-troca novo com a sobra do que foi usado (22/12/2026); ausente quando não sobrou. */
  leftoverCredit?: { code: string; amount: number } | null;
  /** A sobra do vale que o operador entrega em dinheiro; zero ou ausente quando não há. */
  refundedAmount?: number;
}

interface SaleClosingState {
  /**
   * A última venda encerrada. Continua aqui depois de a tela fechar, para o
   * diálogo não esvaziar durante a animação de saída.
   */
  sale: ClosedSale | null;
  /** A tela está aberta. */
  open: boolean;
  /** Quando a tela abriu, em milissegundos. */
  openedAt: number;
  /** Conta as vendas mostradas: remonta o conteúdo a cada uma, mesmo na reedição repetida. */
  seq: number;
  show: (sale: ClosedSale) => void;
  close: () => void;
}

/**
 * A tela de encerramento da venda (pedido do dono, 06/12/2026).
 *
 * Store, como o cartão fidelidade e o comprovante do celular: quem a abre é o
 * checkout (`useSaleCheckout`), e quem a mostra é um diálogo montado em
 * `PdvDialogs`, que não se enxergam.
 */
export const useSaleClosing = create<SaleClosingState>((set) => ({
  sale: null,
  open: false,
  openedAt: 0,
  seq: 0,
  show: (sale) => set((state) => ({ sale, open: true, openedAt: Date.now(), seq: state.seq + 1 })),
  close: () => set({ open: false }),
}));

/**
 * A tela mostra uma venda que ficou na fila, aberta há menos de um minuto?
 *
 * É quando o operador marca "Quem comprou?", e a marca vai no corpo da venda que
 * ainda está na fila (`SaleClosingProfile`). Se a venda subir antes, a marca se
 * perde. O prazo existe porque ninguém fecha a tela da última venda do dia: sem
 * ele, essa venda ficaria presa no aparelho até o dia seguinte.
 */
export function isClosingQueuedSale(): boolean {
  const { open, openedAt, sale } = useSaleClosing.getState();
  return open && sale?.offline === true && Date.now() - openedAt < QUEUED_PROFILE_GRACE_MS;
}
