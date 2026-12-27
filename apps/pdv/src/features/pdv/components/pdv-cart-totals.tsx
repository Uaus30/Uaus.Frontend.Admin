import { Tag, Ticket, TicketCheck, Trash2 } from "lucide-react";
import { Button, useToast } from "@workspace/ui";
import { formatCurrency, round2 } from "@workspace/core";
import { useStoreCreditSplit } from "../hooks/use-store-credit";
import { keepScannerFocus } from "@/lib/scanner-focus";
import { CREDIT_AWAITING_MESSAGE } from "@/services/store-credit-sale";
import { couponShortfall, usePdvStore } from "@/stores/use-pdv-store";

type PdvCartTotalsProps = {
  /** Soma dos itens já com os descontos de linha. */
  subtotal: number;
  /** O que o checkout cobra: subtotal menos descontos, cupom e vales. */
  total: number;
};

const sumCredits = (credits: ReadonlyArray<{ amount: number }>) =>
  round2(credits.reduce((sum, credit) => sum + credit.amount, 0));

/**
 * A conta da venda: subtotal, os abatimentos aplicados e o total final.
 *
 * Lê o store direto em vez de receber tudo por prop: remover um desconto é
 * assunto desta caixa, e passar os removedores de fora só faria o painel
 * renderizar junto.
 */
export function PdvCartTotals({ subtotal, total }: PdvCartTotalsProps) {
  const { toast } = useToast();

  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const applyGlobalDiscount = usePdvStore((state) => state.applyGlobalDiscount);

  const coupon = usePdvStore((state) => state.coupon);
  // Derivado do carrinho a cada render, nunca guardado: bipar um item reajusta o
  // abatimento sozinho, e é este número que vai ao payload e ao comprovante.
  const couponDiscount = usePdvStore((state) => state.getCouponDiscount());
  const removeCoupon = usePdvStore((state) => state.removeCoupon);
  const storeCredits = usePdvStore((state) => state.storeCredits);
  const removeStoreCredit = usePdvStore((state) => state.removeStoreCredit);
  const creditAwaiting = usePdvStore((state) => state.creditAwaiting);
  const split = useStoreCreditSplit();
  // Vale sem nenhum produto: finalizar devolve o valor, e o total fica negativo.
  const refund = usePdvStore((state) => (state.items.length === 0 ? sumCredits(state.storeCredits) : 0));
  // Base do cupom: o que resta depois do desconto da venda, a mesma da conta.
  const shortfall = coupon ? couponShortfall(coupon, Math.max(0, subtotal - globalDiscount)) : 0;

  return (
    <>
      <div className="space-y-2">
        <div className="flex justify-between items-center text-muted-foreground text-sm">
          <span className="uppercase">Subtotal</span>
          <span className="font-mono">{formatCurrency(subtotal)}</span>
        </div>

        {globalDiscount > 0 && (
          <div className="flex justify-between items-center text-emerald-500 font-bold text-sm">
            <span className="flex items-center gap-1">
              <Tag className="w-3 h-3" /> Desconto Total
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono">- {formatCurrency(globalDiscount)}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 text-emerald-500 hover:text-destructive hover:bg-destructive/10 p-0 rounded cursor-pointer"
                onMouseDown={keepScannerFocus}
                onClick={() => {
                  applyGlobalDiscount(0);
                  toast({
                    title: "Desconto Removido",
                    description: "O desconto total foi removido da venda.",
                    duration: 2000,
                  });
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Linha própria, abaixo do desconto e acima do total: é a ordem em que
            a conta acontece (item → global → cupom) e a mesma do comprovante
            impresso. O cupom aparece mesmo abatendo zero — ele foi apresentado
            no balcão, e sumir da tela faria o operador aplicá-lo de novo. */}
        {coupon && (
          <div
            className={`flex justify-between items-center font-bold text-sm ${shortfall > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-500"}`}
          >
            <span className="flex items-center gap-1 min-w-0">
              <Ticket className="w-3 h-3 shrink-0" />
              <span className="truncate">
                CUPOM {coupon.code}
                {shortfall > 0 && ` · faltam ${formatCurrency(shortfall)}`}
              </span>
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono">- {formatCurrency(couponDiscount)}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 text-emerald-500 hover:text-destructive hover:bg-destructive/10 p-0 rounded cursor-pointer"
                onMouseDown={keepScannerFocus}
                onClick={() => {
                  removeCoupon();
                  toast({
                    title: "Cupom Removido",
                    description: `O cupom ${coupon.code} saiu desta venda.`,
                    duration: 2000,
                  });
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* O vale-troca por último: é ele que paga o que sobrou da conta. O valor é
            o que ESTA compra usa, e a sobra aparece ao lado (22/12/2026). */}
        {storeCredits.map((credit) => {
          const usedAmount = split.used.find((used) => used.code === credit.code)?.amount ?? 0;
          const left = round2(credit.amount - usedAmount);
          return (
            <div
              key={credit.code}
              className="flex justify-between items-center font-bold text-sm text-emerald-500"
            >
              <span className="flex items-center gap-1 min-w-0">
                <TicketCheck className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  VALE {credit.code}
                  {refund === 0 && left > 0 && ` · sobram ${formatCurrency(left)}`}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono">- {formatCurrency(refund > 0 ? credit.amount : usedAmount)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 text-emerald-500 hover:text-destructive hover:bg-destructive/10 p-0 rounded cursor-pointer"
                  aria-label={`Tirar o vale ${credit.code}`}
                  disabled={creditAwaiting}
                  title={creditAwaiting ? CREDIT_AWAITING_MESSAGE : undefined}
                  onMouseDown={keepScannerFocus}
                  onClick={() => {
                    removeStoreCredit(credit.code);
                    toast({
                      title: "Vale removido",
                      description: `O vale ${credit.code} continua valendo para o cliente.`,
                      duration: 2000,
                    });
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Rótulo e valor na MESMA linha, como o subtotal logo acima. Empilhados
          eles gastavam duas faixas do rodapé, e essa altura é a que falta na
          lista de itens quando o operador põe a fonte em 120% e o nome do
          produto ocupa duas linhas. O valor mantém o corpo grande: é o número
          que o operador dita para o cliente, e precisa ser legível de pé, a um
          metro da tela. */}
      <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-border/50">
        <p className="text-base text-foreground font-bold uppercase tracking-widest">
          {refund > 0 ? "A devolver" : "Total Final"}
        </p>
        <p
          className={`text-3xl font-mono font-bold tracking-tight ${refund > 0 ? "text-destructive" : "text-foreground"}`}
        >
          {refund > 0 ? `- ${formatCurrency(refund)}` : formatCurrency(total)}
        </p>
      </div>
    </>
  );
}
