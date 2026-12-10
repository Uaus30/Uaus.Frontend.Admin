import { Repeat, Sparkles } from "lucide-react";
import { Label, cn } from "@workspace/ui";

type FirstPurchaseQuestionProps = {
  /** A resposta dada, ou nula enquanto ninguém respondeu. */
  answer: boolean | null;
  onAnswer: (answer: boolean) => void;
};

const OPTIONS = [
  { value: true, label: "Primeira compra", Icon: Sparkles },
  { value: false, label: "Já comprou aqui", Icon: Repeat },
] as const;

/**
 * "É sua primeira compra aqui?" no pagamento (pedido do dono, 06/12/2026): a
 * meta de dezembro é de clientes novos, e a venda sem cliente identificado não
 * dizia se quem comprou era novo na loja.
 *
 * Obrigatória quando aparece — o "Confirmar Pagamento" espera a resposta —,
 * porque pergunta opcional vira pergunta que ninguém faz, e o número do mês
 * sairia do que sobrou. Só aparece onde o servidor não sabe responder sozinho
 * (`asksFirstPurchase`): no cliente de cadastro antigo ele olha o histórico.
 *
 * Dois botões grandes, e não uma caixa de marcar: "não marcado" seria lido
 * como "já comprou", e as duas respostas precisam ser escolhidas de propósito.
 */
export function FirstPurchaseQuestion({ answer, onAnswer }: FirstPurchaseQuestionProps) {
  return (
    <div role="group" aria-labelledby="first-purchase-label" className="space-y-2">
      <Label
        id="first-purchase-label"
        className="text-xs uppercase tracking-wider text-muted-foreground font-semibold"
      >
        É sua primeira compra aqui?
      </Label>
      <div className="grid grid-cols-2 gap-2">
        {OPTIONS.map(({ value, label, Icon }) => {
          const selected = answer === value;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={selected}
              onClick={() => onAnswer(value)}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-center text-sm font-semibold leading-tight transition-all",
                selected
                  ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                  : "border-border hover:bg-muted/40 text-foreground",
              )}
            >
              <Icon aria-hidden className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>
      {answer === null && (
        <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
          Pergunte ao cliente: o pagamento espera a resposta.
        </p>
      )}
    </div>
  );
}
