import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { Banknote, Check, Loader2 } from "lucide-react";
import { clearPdvVoucherHandout, markPdvVoucherHandedOut } from "@workspace/api-client-react";
import { formatCurrency } from "@workspace/core";
import { Button, cn } from "@workspace/ui";
import { invalidatePeriodSales } from "@/hooks/use-cash-register";
import type { SaleVoucher } from "../lib/cart-reminders";

const CONFETTI_COLORS = ["#f97316", "#facc15", "#22c55e", "#3b82f6", "#ec4899"];

/** Posições fixas, e não sorteadas: cada venda vê a mesma festa, e o render é puro. */
const CONFETTI = Array.from({ length: 16 }, (_, index) => ({
  left: `${(index * 37 + 5) % 100}%`,
  color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
  delay: (index % 5) * 0.07,
  drift: ((index % 3) - 1) * 20,
  rotate: (index % 2 ? 1 : -1) * (200 + index * 15),
}));

/** O confete de 1,2 s que cai uma vez dentro do cartão do vale. */
function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0">
      {CONFETTI.map((piece, index) => (
        <motion.span
          key={index}
          className="absolute top-0 h-2.5 w-1.5 rounded-sm"
          style={{ left: piece.left, backgroundColor: piece.color }}
          initial={{ y: -10, x: 0, opacity: 1, rotate: 0 }}
          animate={{ y: 120, x: piece.drift, opacity: 0, rotate: piece.rotate }}
          transition={{ duration: 1.2, delay: piece.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

interface SaleClosingVoucherProps {
  voucher: SaleVoucher;
  /** O ID da venda no servidor; nulo na venda que ficou na fila sem internet. */
  saleId: number | null;
}

/**
 * O vale de volta na tela de encerramento (pedido do dono, 06/12/2026): a venda
 * ganhou o vale da campanha, e o operador entrega o papel ao cliente.
 *
 * O cartão verde, com o confete, é para o operador não esquecer; a imagem da
 * nota de R$ 5 é só na tela — nunca vai para o comprovante. "Entreguei o vale"
 * grava a marca na venda (e um segundo toque a desfaz), para o relatório contar
 * vales que saíram contra vales que voltaram. Sem internet não há o que gravar:
 * o cartão lembra do mesmo jeito, e diz que a entrega não fica registrada.
 *
 * O botão nunca fica desabilitado enquanto grava: botão desabilitado perde o
 * foco, e o bipe do cliente seguinte cairia fora da tela (`useTypeAhead`).
 */
export function SaleClosingVoucher({ voucher, saleId }: SaleClosingVoucherProps) {
  const reduceMotion = useReducedMotion() === true;
  const queryClient = useQueryClient();
  const [handedOut, setHandedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  // A imagem é da nota de R$ 5; vale de outro valor fica com o ícone.
  const showNote = voucher.value === 5 && !imageFailed;

  const toggle = async () => {
    if (saleId === null || busy) return;
    const next = !handedOut;
    setBusy(true);
    setError(null);
    try {
      if (next) await markPdvVoucherHandedOut(saleId, voucher.campaignId);
      else await clearPdvVoucherHandout(saleId);
      setHandedOut(next);
      // O Desempenho conta os vales entregues hoje: relê a lista com a marca nova.
      void invalidatePeriodSales(queryClient);
    } catch {
      setError(
        next
          ? "Não deu para registrar a entrega. Tente de novo."
          : "Não deu para desfazer a marca. Tente de novo.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Vale de volta"
      className="relative overflow-hidden rounded-xl border-2 border-emerald-500 bg-emerald-500/5 p-3"
    >
      {!reduceMotion && <Confetti />}
      <div className="flex items-center gap-3">
        {showNote ? (
          <img
            src="/images/vale-5-reais.jpg"
            alt=""
            className="h-14 w-auto shrink-0 rounded-md shadow-sm"
            // Fora do cache do aplicativo (sem internet), a nota cai no ícone.
            onError={() => setImageFailed(true)}
          />
        ) : (
          <Banknote aria-hidden className="h-10 w-10 shrink-0 text-emerald-600" />
        )}
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-tight text-emerald-700 dark:text-emerald-300">
            Entregue o vale de {formatCurrency(voucher.value)}
          </p>
          <p className="text-sm text-muted-foreground">{voucher.campaignName} · vale na próxima compra</p>
        </div>
      </div>

      {saleId !== null ? (
        <Button
          type="button"
          variant="outline"
          aria-pressed={handedOut}
          aria-busy={busy}
          className={cn(
            "mt-3 h-10 w-full gap-2 border-emerald-500/60",
            handedOut && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white",
          )}
          onClick={() => void toggle()}
        >
          {busy ? (
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
          ) : (
            handedOut && <Check aria-hidden className="h-4 w-4" />
          )}
          Entreguei o vale
        </Button>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Sem internet, a entrega do vale não fica registrada.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
