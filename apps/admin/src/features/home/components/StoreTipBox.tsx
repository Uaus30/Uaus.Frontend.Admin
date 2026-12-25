import { useRef, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { StoreTipAnswerName } from "@workspace/api-client-react";
import { cn } from "@workspace/ui";
import { useScreenState } from "@/hooks/use-screen-state";
import { useStoreTipAnswer } from "../hooks/useStoreTipAnswer";
import { useStoreTips, type StoreTipView } from "../hooks/useStoreTips";
import { useTipRotation } from "../hooks/useTipRotation";
import { StoreTipCard } from "./StoreTipCard";
import { StoreTipLamp } from "./StoreTipLamp";
import { StoreTipThanks } from "./StoreTipThanks";

/** As estrelinhas do fundo: posição, tamanho e atraso, para não piscarem juntas. */
const SPARKLES = [
  { className: "right-[8%] top-2 h-5 w-5", delay: "0s" },
  { className: "right-[24%] top-6 h-3 w-3", delay: "0.9s" },
  { className: "left-[46%] top-3 h-4 w-4", delay: "1.7s" },
  { className: "bottom-2 left-[3%] h-4 w-4", delay: "2.3s" },
  { className: "bottom-1.5 right-[38%] h-3 w-3", delay: "0.5s" },
];

/** O enfeite atrás do conteúdo: brilho que atravessa a caixa e estrelinhas. */
function TipBoxGlitter() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute -left-10 -top-16 h-56 w-56 rounded-full bg-yellow-200/50 blur-3xl" />
      <div className="animate-tip-shine absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      {SPARKLES.map(({ className, delay }) => (
        <svg
          key={className}
          viewBox="0 0 24 24"
          className={`animate-tip-twinkle absolute fill-yellow-100 ${className}`}
          style={{ animationDelay: delay }}
        >
          <path d="M12 0c1.2 6.8 5.2 10.8 12 12-6.8 1.2-10.8 5.2-12 12-1.2-6.8-5.2-10.8-12-12 6.8-1.2 10.8-5.2 12-12z" />
        </svg>
      ))}
    </div>
  );
}

/** O que o cartão diz quando não há sugestão para mostrar. */
function TipMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start justify-center gap-2 [grid-area:1/1]">
      <p className="text-base font-semibold leading-snug text-orange-950 @xl:text-lg">{title}</p>
      {children}
    </div>
  );
}

/**
 * "Sugestão inteligente": a caixa no topo do Início (pedido do dono, 23/12/2026) —
 * laranja, animada e feliz, com uma sugestão por vez.
 *
 * Nasce recolhida numa linha, e só abre com o toque (25/12/2026): quem entrou para ir a
 * outra tela não passa mais por ela. Enquanto recolhida não busca nada. O voltar
 * devolve a caixa aberta a quem saiu dela por um dos botões.
 *
 * Aberta, nenhum estado muda o tamanho dela: carregando, sem sugestão e sem rede ocupam
 * o mesmo cartão, porque a grade de botões logo abaixo não pode pular embaixo do dedo.
 *
 * O desenho muda pela largura da CAIXA (`@xl`), e não da janela: num tablet com o menu
 * lateral aberto sobram 330px para ela.
 */
export function StoreTipBox() {
  const [isOpen, setIsOpen] = useScreenState("home.tipOpen", false);
  const { tips, isLoading, isError, isRetrying, retry } = useStoreTips(isOpen);
  const { index, isManual, next, previous, stop, holdProps } = useTipRotation(isOpen ? tips.length : 0);
  const { answering, answer, trackAction } = useStoreTipAnswer();
  const cardRef = useRef<HTMLDivElement>(null);
  const canSwitch = tips.length > 1 && !answering;

  function handleAnswer(view: StoreTipView, type: StoreTipAnswerName) {
    stop();
    // O botão clicado some junto com a sugestão: sem isto, quem usa o teclado voltaria ao
    // começo da página a cada resposta.
    cardRef.current?.focus({ preventScroll: true });
    void answer(view.tip, type);
  }

  return (
    <section
      aria-labelledby="store-tips-title"
      className={cn(
        // O respiro de cima e dos lados é o mesmo nos dois estados: a linha que abre
        // fica embaixo do dedo para fechar.
        "@container relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-amber-300 via-orange-400 to-orange-600 px-3 py-1 shadow-orange-500/25 sm:px-5",
        isOpen ? "shadow-xl" : "shadow-lg",
      )}
    >
      {isOpen && <TipBoxGlitter />}

      <div className={cn("flex flex-col gap-1", isOpen && tips.length <= 1 && "pb-2 sm:pb-4")}>
        <h2 id="store-tips-title">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl text-left font-display text-lg font-extrabold leading-tight text-orange-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-950 @xl:text-2xl"
          >
            Sugestão inteligente
            <StoreTipLamp isPulsing={!isOpen} />
            <ChevronDown
              className={cn("ml-auto h-5 w-5 shrink-0 transition-transform", isOpen && "rotate-180")}
              aria-hidden="true"
            />
          </button>
        </h2>

        {isOpen && (
          <div
            ref={cardRef}
            {...holdProps}
            tabIndex={-1}
            // Só anuncia a troca que a pessoa pediu; a automática falaria por cima dela.
            aria-live={isManual ? "polite" : "off"}
            className="grid min-h-[22rem] rounded-2xl bg-orange-50 p-4 shadow-lg shadow-orange-900/20 outline-none @xs:min-h-[20.5rem] @[23rem]:min-h-[19rem] @sm:min-h-[16rem] @xl:min-h-[13.5rem] @4xl:min-h-[12rem]"
          >
            {tips.map((view, i) => (
              <StoreTipCard
                key={view.key}
                view={view}
                isActive={i === index && !answering}
                onAnswer={(type) => handleAnswer(view, type)}
                onOpenAction={() => trackAction(view.tip)}
              />
            ))}

            {answering && <StoreTipThanks answer={answering} />}

            {isLoading && (
              <TipMessage title="Buscando sugestões para a loja…">
                <span aria-hidden="true" className="flex gap-1.5 pt-1">
                  {["0s", "0.15s", "0.3s"].map((delay) => (
                    <span
                      key={delay}
                      className="h-2.5 w-2.5 rounded-full bg-orange-500 motion-safe:animate-bounce"
                      style={{ animationDelay: delay }}
                    />
                  ))}
                </span>
              </TipMessage>
            )}

            {isError && (
              <TipMessage title="Não deu para buscar as sugestões agora.">
                <p className="text-sm text-orange-900">Os botões abaixo continuam funcionando.</p>
                <button
                  type="button"
                  onClick={retry}
                  disabled={isRetrying}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-700 px-5 text-sm font-bold text-white transition hover:bg-orange-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-950 focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  <RotateCcw className={isRetrying ? "h-4 w-4 animate-spin" : "h-4 w-4"} aria-hidden="true" />
                  Tentar de novo
                </button>
              </TipMessage>
            )}

            {!isLoading && !isError && !answering && tips.length === 0 && (
              <TipMessage title="Tudo em ordem por aqui!">
                <p className="text-sm text-orange-900">
                  Nenhuma sugestão a mais para hoje. Amanhã tem outras.
                </p>
              </TipMessage>
            )}
          </div>
        )}

        {isOpen && tips.length > 1 && (
          <div className="flex items-center justify-center text-orange-950" {...holdProps}>
            <TipArrow label="Sugestão anterior" onClick={previous} disabled={!canSwitch}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </TipArrow>
            <span className="min-w-9 text-center text-sm font-bold tabular-nums">
              {index + 1}
              <span className="sr-only"> de </span>
              <span aria-hidden="true">/</span>
              {tips.length}
            </span>
            <TipArrow label="Próxima sugestão" onClick={next} disabled={!canSwitch}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </TipArrow>
          </div>
        )}
      </div>
    </section>
  );
}

interface TipArrowProps {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
}

function TipArrow({ label, onClick, disabled, children }: TipArrowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-950 active:scale-90"
    >
      {children}
    </button>
  );
}
