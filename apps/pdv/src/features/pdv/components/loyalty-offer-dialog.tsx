import { useRef } from "react";
import { Gift, Star } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  LoyaltyStampSlots,
  cn,
} from "@workspace/ui";
import { useLoyaltyOffer, useLoyaltyOfferFlow } from "../hooks/use-loyalty-offer";
import { usePdvRemindersStore } from "../hooks/use-pdv-reminders";
import { describeLoyaltyOffer } from "../lib/loyalty-offer";

/**
 * As estrelinhas do topo dourado: onde ficam, o tamanho e quando cada uma
 * brilha. Atrasos diferentes para não piscarem juntas, como um letreiro.
 */
const SPARKLES = [
  { className: "left-[7%] top-[16%] h-4 w-4", delay: "0ms" },
  { className: "left-[18%] top-[58%] h-3 w-3", delay: "450ms" },
  { className: "left-[30%] top-[9%] h-2.5 w-2.5", delay: "900ms" },
  { className: "right-[30%] top-[7%] h-3 w-3", delay: "600ms" },
  { className: "right-[17%] top-[60%] h-3 w-3", delay: "250ms" },
  { className: "right-[8%] top-[20%] h-5 w-5", delay: "750ms" },
];

/**
 * "Quer participar do cartão fidelidade?" (pedido do dono, 10/12/2026): a
 * pergunta que o FINALIZAR faz quando o lembrete do balcão oferece o cartão e
 * ninguém identificou o cliente. O operador lê em voz alta; o cliente vê o
 * cartão — a 1ª estrela brilhando (esta compra) e o presente do primeiro prêmio.
 *
 * - **Sim:** abre a busca de cliente (telefone, CPF ou nome, e o "Cadastrar novo
 *   cliente"); com o cliente identificado, a venda segue para o pagamento.
 * - **Não:** segue para o pagamento, e a venda não pergunta de novo.
 * - **Esc, X ou fora:** volta para a venda.
 *
 * As estrelinhas só brilham para quem não pediu ao sistema menos animação.
 */
export function LoyaltyOfferDialog() {
  useLoyaltyOfferFlow();
  const open = useLoyaltyOffer((state) => state.open);
  const accept = useLoyaltyOffer((state) => state.accept);
  const decline = useLoyaltyOffer((state) => state.decline);
  const dismiss = useLoyaltyOffer((state) => state.dismiss);
  const card = describeLoyaltyOffer(usePdvRemindersStore((state) => state.reminders));

  // O foco abre na própria pergunta, e não no "Sim": o leitor de código de
  // barras termina cada bipe com um Enter, e um produto bipado com a modal
  // aberta aceitaria a oferta sozinho. O Tab leva ao "Sim".
  const contentRef = useRef<HTMLDivElement>(null);
  // Respondida, a modal não devolve o cursor ao FINALIZAR ao sair: ele já é da
  // busca de cliente ("Sim") ou do pagamento ("Não"), que abriram por cima — e a
  // devolução, que vem no fim da animação de saída, o roubaria deles.
  const answered = useRef(false);
  const answer = (action: () => void) => () => {
    answered.current = true;
    action();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && dismiss()}>
      <DialogContent
        ref={contentRef}
        className="gap-0 border-2 border-amber-400 p-0 outline-none sm:max-w-[28rem] sm:rounded-2xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          answered.current = false;
          contentRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (answered.current) event.preventDefault();
        }}
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 px-6 pb-6 pt-8 text-center text-amber-950">
          {SPARKLES.map((sparkle) => (
            <Star
              key={sparkle.className}
              aria-hidden
              className={cn("absolute fill-white text-white motion-safe:animate-pulse", sparkle.className)}
              style={{ animationDelay: sparkle.delay }}
            />
          ))}
          <div className="relative mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-white/30 shadow-[0_0_32px_8px_rgba(255,255,255,0.55)] ring-4 ring-white/50">
            <Star
              aria-hidden
              className="h-11 w-11 fill-white text-white drop-shadow-[0_2px_3px_rgba(180,83,9,0.7)] motion-safe:animate-pulse"
            />
          </div>
          <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-amber-900/80">
            Antes de finalizar, pergunte
          </p>
          <DialogTitle className="relative mt-1 font-display text-2xl font-extrabold leading-tight">
            Quer participar do cartão fidelidade?
          </DialogTitle>
        </div>

        <div className="space-y-4 px-6 pb-6 pt-5">
          {card && card.slots.length > 0 && <LoyaltyStampSlots slots={card.slots} />}

          <DialogDescription className="text-center text-sm text-muted-foreground">
            Esta compra já ganha 1 carimbo.
          </DialogDescription>

          {card && (
            <p className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/70 bg-amber-400/15 px-4 py-3 text-center text-base font-semibold text-amber-900 dark:text-amber-200">
              <Gift aria-hidden className="h-6 w-6 shrink-0 text-amber-600 dark:text-amber-300" />
              {card.prizeText}
            </p>
          )}

          <div className="grid gap-2 pt-1">
            <Button
              type="button"
              className="h-14 gap-2 bg-gradient-to-br from-amber-400 to-orange-500 text-lg font-bold text-amber-950 shadow-lg shadow-amber-500/30 hover:from-amber-300 hover:to-orange-400"
              onClick={answer(accept)}
            >
              <Star aria-hidden className="h-5 w-5 fill-current" /> Sim, quer participar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 text-base font-semibold"
              onClick={answer(decline)}
            >
              Não, seguir para o pagamento
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
