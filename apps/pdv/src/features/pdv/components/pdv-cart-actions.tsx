import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PackageMinus, PauseCircle, Settings, Tag, Ticket, UserRound, X } from "lucide-react";
import { Button } from "@workspace/ui";
import { Hint } from "@/components/hint";
import { CUSTOMER_SHORTCUT_KEY } from "../hooks/use-customer-dialog";
import { COUPON_SHORTCUT_KEY } from "./coupon-dialog";

export type PdvCartActionsProps = {
  /** Há algo no carrinho. Sem itens não há o que descontar, pausar ou cancelar. */
  hasItems: boolean;
  /** Há vale-troca aplicado: sem itens, o FINALIZAR devolve o valor em dinheiro. */
  hasStoreCredit?: boolean;
  /** ID da venda sendo reeditada, ou null numa venda nova. */
  editingSaleId: number | null;
  /**
   * O servidor recusaria a venda, então o finalizar não pode nem ser oferecido:
   * a loja usa controle de caixa e não há sessão aberta, ou há conferência de
   * estoque em andamento (23/09/2026).
   */
  checkoutBlocked: boolean;
  /** Abre o checkout. */
  onCheckout: () => void;
  /** Abre o diálogo de desconto sobre o total da venda. */
  onDiscount: () => void;
  /** Abre o diálogo de cupom. */
  onCoupon: () => void;
  /** Guarda a venda em espera e libera o caixa. */
  onHoldSale: () => void;
  /** Pede a confirmação de cancelamento — nunca cancela direto. */
  onCancelSale: () => void;
  /**
   * Abre a baixa de estoque do que está no carrinho (consumo, perda, doação) em
   * vez de vendê-lo. Botão próprio desde 20/12/2026: o link do pagamento era tão
   * discreto que o operador não o via.
   */
  onWriteOff: () => void;
  /** Abre a busca de cliente. O botão Cliente mora na engrenagem (pedido do dono, 01/10/2026). */
  onCustomer: () => void;
  /** O cliente já identificado: o botão vira "trocar cliente". */
  customerName?: string | null;
};

/**
 * Reedição mexe numa venda que já existe na API; pausá-la deixaria a fila
 * apontando para um registro que pode mudar por fora.
 */
const holdTitle = (editingSaleId: number | null) =>
  editingSaleId ? "Conclua ou descarte a edição antes de pausar" : "Guardar esta venda e liberar o caixa";

/** Numa reedição o botão não descarta uma venda, e sim as alterações dela. */
const cancelLabel = (editingSaleId: number | null) => (editingSaleId ? "DESCARTAR EDIÇÃO" : "CANCELAR VENDA");

/** Reedição mexe numa venda que já existe: ela não vira baixa (cancelá-la é outro caminho). */
const writeOffTitle = (editingSaleId: number | null) =>
  editingSaleId
    ? "Uma venda em edição não vira baixa: conclua ou descarte a edição"
    : "Não é venda? Tirar do estoque como consumo, perda ou doação";

/**
 * `preventDefault` no mousedown: sem ele o clique traz o foco para o botão, e o
 * Radix devolveria o cursor PARA CÁ ao fechar o diálogo — o próximo bipe do
 * leitor seria digitado num botão e sumiria. Assim o foco nunca sai do campo de
 * busca, e é para lá que ele volta.
 */
const keepFocusOnSearch = (event: { preventDefault: () => void }) => event.preventDefault();

/**
 * Rodapé do resumo da venda: só o finalizar, com as outras cinco ações atrás da
 * engrenagem. É o único rodapé desde 07/10/2026 — o estendido, com os botões
 * sempre à vista, saiu a pedido do dono (ver `PdvCartPanel`).
 *
 * A gaveta é posicionada em `absolute` contra o RODAPÉ do resumo — quem renderiza
 * este componente precisa ser `relative` e `overflow-hidden`. É de propósito: ela
 * cobre a conta da venda, que é o espaço que sobra sem empurrar a lista de itens,
 * e o `overflow-hidden` esconde a gaveta enquanto ela desliza por fora da tela.
 *
 * Escape e clique fora fecham. São as duas saídas que o operador tenta primeiro,
 * e uma gaveta que só fecha pelo "x" cobre o total da venda no balcão.
 */
export function PdvCartActionsCompact({
  hasItems,
  hasStoreCredit = false,
  editingSaleId,
  checkoutBlocked,
  onCheckout,
  onDiscount,
  onCoupon,
  onHoldSale,
  onCancelSale,
  onWriteOff,
  onCustomer,
  customerName,
}: PdvCartActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const gearRef = useRef<HTMLButtonElement>(null);

  // `pointerdown` em vez de `click` pelo mesmo motivo do menu sanduíche: no
  // touchscreen do balcão, esperar o `click` deixa a gaveta piscando por cima do
  // que foi tocado. O toque na própria engrenagem é ignorado porque ela já
  // alterna o estado — sem a guarda ela fecharia e reabriria no mesmo toque.
  useEffect(() => {
    if (!isOpen) return;

    const aoApontar = (event: PointerEvent) => {
      const alvo = event.target as Node;
      if (drawerRef.current?.contains(alvo) || gearRef.current?.contains(alvo)) return;
      setIsOpen(false);
    };

    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", aoApontar);
    document.addEventListener("keydown", aoTeclar);

    return () => {
      document.removeEventListener("pointerdown", aoApontar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [isOpen]);

  /** Toda ação fecha a gaveta antes de agir: o que ela abre cobre a tela. */
  const run = (action: () => void) => () => {
    setIsOpen(false);
    action();
  };

  return (
    <>
      <div className="flex gap-2">
        <Button
          className="flex-1 h-12 font-bold text-sm tracking-widest bg-gradient-to-br from-primary to-orange-600 shadow-lg shadow-primary/20"
          disabled={(!hasItems && !hasStoreCredit) || checkoutBlocked}
          onClick={onCheckout}
        >
          {!hasItems && hasStoreCredit ? "DEVOLVER EM DINHEIRO" : "FINALIZAR"}
        </Button>
        <Hint label="Mais ações da venda">
          <Button
            ref={gearRef}
            variant="outline"
            // Quadrado da altura do finalizar: é botão de balcão, tocado com o
            // polegar, e um alvo menor que o dedo erraria o clique.
            className="h-12 w-12 shrink-0 border-primary/20 hover:bg-primary/5 cursor-pointer"
            onMouseDown={keepFocusOnSearch}
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-label="Mais ações da venda"
          >
            <Settings className="w-5 h-5 text-primary" />
          </Button>
        </Hint>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={drawerRef}
            role="dialog"
            aria-label="Ações da venda"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.18, ease: "easeOut" }}
            // 3 colunas e mais largura em vez de uma 3ª fileira: a gaveta tem a
            // altura do rodapé, e o rodapé sem cliente (sem a linha do cliente,
            // sem desconto nem cupom) tem uns 160px — uma fileira a mais cortava
            // PAUSAR e CANCELAR. A BAIXA (20/12/2026) entrou na segunda fileira,
            // e a gaveta ganhou 3rem para os três caberem lado a lado.
            className="absolute inset-y-0 right-0 z-30 flex w-[23rem] max-w-full flex-col gap-2 rounded-l-xl border border-border/60 bg-card/80 p-3 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Ações da Venda
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar ações da venda"
                className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {/* Primeiro: identificar o cliente vem antes de tudo na venda, e é o
                  que o programa de fidelidade precisa. */}
              <Hint
                label={`${customerName ? "Trocar o cliente" : "Identificar o cliente"} (${CUSTOMER_SHORTCUT_KEY})`}
              >
                <Button
                  variant="outline"
                  aria-label={
                    customerName
                      ? `Trocar cliente (${CUSTOMER_SHORTCUT_KEY})`
                      : `Cliente (${CUSTOMER_SHORTCUT_KEY})`
                  }
                  className="h-9 gap-1 text-[10px] font-bold tracking-wider border-primary/20 hover:bg-primary/5 cursor-pointer"
                  onMouseDown={keepFocusOnSearch}
                  onClick={run(onCustomer)}
                >
                  <UserRound className="h-3.5 w-3.5" /> {customerName ? "TROCAR" : "CLIENTE"}
                </Button>
              </Hint>
              <Button
                variant="outline"
                className="h-9 gap-1 text-[10px] font-bold tracking-wider border-primary/20 hover:bg-primary/5 cursor-pointer"
                onClick={run(onDiscount)}
                disabled={!hasItems}
              >
                <Tag className="h-3.5 w-3.5" /> DESCONTO
              </Button>
              <Hint label={`Aplicar cupom ou vale-troca (${COUPON_SHORTCUT_KEY})`}>
                <Button
                  variant="outline"
                  className="h-9 gap-1 text-[10px] font-bold tracking-wider border-primary/20 hover:bg-primary/5 cursor-pointer"
                  onMouseDown={keepFocusOnSearch}
                  onClick={run(onCoupon)}
                  // Com o carrinho vazio também: o vale devolvido em dinheiro não
                  // tem produto nenhum (22/12/2026).
                >
                  <Ticket className="h-3.5 w-3.5" /> CUPOM/VALE
                </Button>
              </Hint>
              <Hint label={holdTitle(editingSaleId)}>
                <Button
                  variant="outline"
                  className="h-9 gap-1 text-[10px] font-bold tracking-wider border-primary/20 hover:bg-primary/5 cursor-pointer disabled:opacity-40"
                  onClick={run(onHoldSale)}
                  disabled={!hasItems || editingSaleId !== null}
                >
                  <PauseCircle className="h-3.5 w-3.5" /> PAUSAR
                </Button>
              </Hint>
              <Hint label={writeOffTitle(editingSaleId)}>
                <Button
                  variant="outline"
                  className="h-9 gap-1 text-[10px] font-bold tracking-wider border-sky-500/50 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-400 cursor-pointer disabled:opacity-40"
                  onClick={run(onWriteOff)}
                  disabled={!hasItems || editingSaleId !== null}
                >
                  <PackageMinus className="h-3.5 w-3.5" /> BAIXA
                </Button>
              </Hint>
              <Button
                variant="outline"
                className="h-9 whitespace-normal px-1 text-center text-[10px] font-bold leading-tight tracking-wider border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
                onClick={run(onCancelSale)}
                // Na edição, mesmo sem itens: tirar todos não pode prender o caixa nela.
                disabled={!hasItems && !hasStoreCredit && editingSaleId === null}
              >
                {cancelLabel(editingSaleId)}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
