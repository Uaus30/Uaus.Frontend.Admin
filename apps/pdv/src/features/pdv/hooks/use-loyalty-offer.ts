import { useEffect } from "react";
import { create } from "zustand";
import { hasIdentifiedCustomer } from "@/stores/pdv-cart";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useCartReminder } from "./use-cart-reminder";
import { useCustomerDialog } from "./use-customer-dialog";

/**
 * A pergunta "Quer participar do cartão fidelidade?" no FINALIZAR (pedido do
 * dono, 10/12/2026). O lembrete do pé da busca não bastou: o operador esquecia
 * de perguntar. Store, como o do diálogo de cliente: quem pergunta é o carrinho
 * (`useRequestCheckout`), e quem responde é a modal em `PdvDialogs`.
 */
export const useLoyaltyOffer = create<{
  open: boolean;
  /**
   * "Sim": a busca de cliente está aberta, e a venda segue para o pagamento
   * quando ela fechar com o cliente identificado (`useLoyaltyOfferFlow`).
   */
  awaitingCustomer: boolean;
  /**
   * "Não" nesta venda: o FINALIZAR não pergunta de novo. Sem isso, quem volta
   * do pagamento para tirar um item ouviria a pergunta outra vez, com o cliente
   * que já disse não esperando. Zera quando o carrinho esvazia — inclusive
   * quando a venda é pausada para retomar outra (`useLoyaltyOfferFlow`).
   */
  declined: boolean;
  ask: () => void;
  /** "Sim": abre a busca de cliente, com o "Cadastrar novo cliente" a um toque. */
  accept: () => void;
  /** "Não": segue para o pagamento, como o FINALIZAR sem a pergunta. */
  decline: () => void;
  /** Esc, X ou clique fora: volta para a venda, sem decidir nada. */
  dismiss: () => void;
  reset: () => void;
}>((set) => ({
  open: false,
  awaitingCustomer: false,
  declined: false,
  ask: () => set({ open: true }),
  accept: () => {
    // A busca abre ANTES de marcar a espera: com a ordem inversa, um render no
    // meio veria "esperando cliente" com a busca fechada e iria para o pagamento.
    useCustomerDialog.getState().show("search");
    set({ open: false, awaitingCustomer: true });
  },
  decline: () => {
    set({ open: false, declined: true });
    usePdvStore.getState().setCheckout();
  },
  dismiss: () => set({ open: false }),
  reset: () => set({ open: false, awaitingCustomer: false, declined: false }),
}));

/**
 * O que o FINALIZAR faz: pergunta do cartão fidelidade quando o lembrete do
 * balcão oferece o cartão — programa ligado, compra que já ganha carimbo, sem
 * cliente identificado e fora da reedição (`planCartReminder`) —, e vai direto
 * para o pagamento no resto. É a mesma conta do lembrete, de propósito: o
 * cartão do pé da busca e a pergunta nunca discordam.
 *
 * @param total O total a pagar, já com os descontos.
 */
export function useRequestCheckout(total: number): () => void {
  const offerCard = useCartReminder(total)?.offerCard ?? false;
  const declined = useLoyaltyOffer((state) => state.declined);
  const ask = useLoyaltyOffer((state) => state.ask);
  const setCheckout = usePdvStore((state) => state.setCheckout);

  return () => (offerCard && !declined ? ask() : setCheckout());
}

/**
 * O resto da conversa, montado junto com a modal: o "Sim" que termina no
 * pagamento quando o cliente é identificado (escolhido, achado pelo número ou
 * cadastrado agora, até sem internet), e o "Não" esquecido quando a venda acaba.
 *
 * Fechar a busca sem cliente volta para a venda, e não para o pagamento: pode
 * ter sido o cliente que desistiu, ou o operador que errou o toque — o próximo
 * FINALIZAR pergunta de novo.
 */
export function useLoyaltyOfferFlow() {
  const customerDialogOpen = useCustomerDialog((state) => state.open);
  const awaitingCustomer = useLoyaltyOffer((state) => state.awaitingCustomer);

  // A venda acaba — paga, cancelada ou pausada — quando o carrinho esvazia, e o
  // "Não" vai embora com ela. Pela assinatura do store, e não por um efeito do
  // React: o "Pausar a atual e continuar" das vendas em espera esvazia e enche
  // o carrinho na mesma jogada (`holdSale` e `resumeHeldSale`), sem render no
  // meio. Um efeito nunca veria o carrinho vazio, e a venda retomada herdaria o
  // "Não" do outro cliente.
  useEffect(
    () =>
      usePdvStore.subscribe((state, previous) => {
        if (state.items.length === 0 && previous.items.length > 0) useLoyaltyOffer.getState().reset();
      }),
    [],
  );

  useEffect(() => {
    if (!awaitingCustomer || customerDialogOpen) return;
    useLoyaltyOffer.setState({ awaitingCustomer: false });
    const { consumer, setCheckout } = usePdvStore.getState();
    if (hasIdentifiedCustomer(consumer)) setCheckout();
  }, [awaitingCustomer, customerDialogOpen]);
}
