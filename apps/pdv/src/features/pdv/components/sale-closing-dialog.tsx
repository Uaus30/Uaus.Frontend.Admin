import { useState } from "react";
import { CheckCircle2, CloudOff, Heart, Printer, ScrollText, Share2 } from "lucide-react";
import { formatCurrency } from "@workspace/core";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  StoreCreditTicket,
  cn,
} from "@workspace/ui";
import { usePdvScreen } from "@/hooks/use-pdv-screen";
import { useLoyaltyStore } from "../hooks/use-loyalty";
import { useReceiptPrinter } from "../hooks/use-receipt-printer";
import { useReceiptShare } from "../hooks/use-receipt-share";
import { useSaleClosing, type ClosedSale } from "../hooks/use-sale-closing";
import { useTypeAhead } from "../hooks/use-type-ahead";
import { greetingName, withLoyaltyBalance } from "../lib/sale-closing";
import { SaleClosingLoyalty } from "./sale-closing-loyalty";
import { SaleClosingProfile } from "./sale-closing-profile";
import { SaleClosingVoucher } from "./sale-closing-voucher";
import { StoreCreditActions } from "./store-credit-actions";

type SaleClosingDialogProps = {
  /** A tela fechou: o cursor volta para a busca (regra 7). */
  onClosed?: () => void;
  /**
   * O que foi digitado ou bipado com a tela aberta, entregue à busca do balcão.
   * `submit` diz que veio com Enter — o leitor —, e a busca roda na hora.
   */
  onTypeAhead: (text: string, submit: boolean) => void;
};

function headline(sale: ClosedSale): { title: string; description: string } {
  if (sale.offline) {
    return {
      title: "Venda registrada sem internet",
      description: `Cupom ${sale.receiptNumber}. Sobe para o servidor quando a conexão voltar.`,
    };
  }
  if (sale.reedition) {
    return {
      title: `Venda #${sale.receiptNumber} atualizada`,
      description: "A venda foi regravada com as mudanças.",
    };
  }
  return { title: `Venda #${sale.receiptNumber} finalizada`, description: "Pagamento confirmado." };
}

/**
 * A tela de encerramento, depois de toda venda (pedido do dono, 06/12/2026).
 *
 * Até aqui a venda sem cliente acabava num aviso que sumia e na caixa de
 * impressão do navegador, e a com cliente, no cartão digital. Agora as duas
 * acabam aqui: o troco em letra grande, o "Obrigado, Maria! Até a próxima" para
 * o cliente identificado, o cartão fidelidade com a estrela dourada e o
 * comprovante **só quando pedido** — a impressão automática saiu, porque a
 * caixa do navegador cobria esta tela e gastava bobina em quem não queria papel.
 *
 * - **Balcão:** "Imprimir" e "Compartilhar". **Celular:** só "Compartilhar",
 *   que lá não há impressora (regra 18). "Compartilhar" abre a imagem do
 *   comprovante, com a prévia, por cima desta tela (`ReceiptShareDialog`).
 * - **"Nova venda"** é o botão grande e já vem focado. Enter fecha a tela de
 *   qualquer botão — depois de tocar em "Carimbei" ou "Imprimir" o foco fica
 *   neles, e o Enter da próxima venda não pode desfazer nem reimprimir. Esc e o
 *   clique fora também fecham.
 * - **O próximo cliente não espera:** o que o leitor bipa com a tela aberta
 *   fecha a tela e vai para a busca (`useTypeAhead`), e o produto entra no
 *   carrinho como sempre.
 */
export function SaleClosingDialog({ onClosed, onTypeAhead }: SaleClosingDialogProps) {
  const sale = useSaleClosing((state) => state.sale);
  const open = useSaleClosing((state) => state.open);
  const seq = useSaleClosing((state) => state.seq);
  const close = useSaleClosing((state) => state.close);

  const typeAhead = useTypeAhead({
    active: open,
    onForward: (text, submit) => {
      close();
      onTypeAhead(text, submit);
    },
    onEnter: close,
  });

  return (
    <Dialog open={open && sale !== null} onOpenChange={(next) => !next && close()}>
      <DialogContent
        className="max-h-[96dvh] overflow-y-auto border-border bg-card p-5 shadow-2xl sm:max-w-[520px]"
        onKeyDownCapture={typeAhead}
        // Ao fechar, o cursor volta para a busca; senão o primeiro bipe da
        // próxima venda se perde.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed?.();
        }}
      >
        {/* A chave remonta o conteúdo a cada venda: o "Carimbei" e o "com saldo"
            da venda anterior não podem vazar para a seguinte. */}
        {sale && <SaleClosingContent key={seq} sale={sale} onNewSale={close} />}
      </DialogContent>
    </Dialog>
  );
}

function SaleClosingContent({ sale, onNewSale }: { sale: ClosedSale; onNewSale: () => void }) {
  const desk = usePdvScreen() === "desk";
  const { sendReceiptToPrinter } = useReceiptPrinter();
  const showStatement = useLoyaltyStore((state) => state.showStatement);

  const { title, description } = headline(sale);
  const card = sale.loyalty?.card ?? null;
  // Com o cartão, o comprovante leva o saldo por padrão: é o papel que mostra
  // ao cliente quanto falta para o prêmio. Desmarcável, para quem só quer a conta.
  const [withBalance, setWithBalance] = useState(true);
  const receipt = withBalance ? withLoyaltyBalance(sale.receipt, sale.loyalty) : sale.receipt;
  const name = sale.customer ? greetingName(sale.customer.name) : "";
  const customerId = sale.customer?.id ?? null;
  const saleId = !sale.offline && typeof sale.receiptNumber === "number" ? sale.receiptNumber : null;

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        {sale.offline ? (
          <CloudOff aria-hidden className="h-9 w-9 shrink-0 text-amber-500" />
        ) : (
          <CheckCircle2
            aria-hidden
            className="h-9 w-9 shrink-0 text-emerald-500 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-500"
          />
        )}
        <div className="min-w-0">
          <DialogTitle className="font-display text-xl font-bold">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </div>
      </header>

      <div className={cn("grid gap-2", sale.change > 0 && "grid-cols-2")}>
        <div className="rounded-xl border border-border px-4 py-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatCurrency(sale.total)}</p>
        </div>
        {sale.change > 0 && (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Troco
            </p>
            <p className="font-display text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatCurrency(sale.change)}
            </p>
          </div>
        )}
      </div>

      {(sale.refundedAmount ?? 0) > 0 && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-center font-semibold">
          Devolva {formatCurrency(sale.refundedAmount ?? 0)} ao cliente: é a sobra do vale-troca.
        </p>
      )}

      {sale.leftoverCredit && (
        <StoreCreditTicket
          code={sale.leftoverCredit.code}
          amount={formatCurrency(sale.leftoverCredit.amount)}
          hint="Vale novo com a sobra. Entregue o código ao cliente: o anterior não vale mais."
        >
          <StoreCreditActions
            code={sale.leftoverCredit.code}
            amount={sale.leftoverCredit.amount}
            saleId={saleId ?? 0}
            issuedAt={sale.receipt.createdAt}
            customerName={sale.customer?.name}
            customerPhone={sale.customer?.phone}
          />
        </StoreCreditTicket>
      )}

      {name && !sale.reedition && (
        <p className="text-balance text-center font-display text-3xl font-bold leading-tight motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-700">
          Obrigado, {name}! Até a próxima{" "}
          <Heart
            aria-label="coração"
            className="inline h-7 w-7 -translate-y-0.5 fill-orange-500 text-orange-500"
          />
        </p>
      )}

      {sale.customer && sale.offline && (
        <p className="text-center text-sm text-muted-foreground">
          O cartão fidelidade é atualizado quando a venda subir.
        </p>
      )}

      {sale.loyalty && <SaleClosingLoyalty outcome={sale.loyalty} />}

      {sale.voucher && <SaleClosingVoucher voucher={sale.voucher} saleId={saleId} />}

      {/* Venda sem cliente: o perfil de olho. Com cliente, o perfil é o do
          cadastro; na reedição, a venda já teve o seu encerramento. */}
      {!sale.customer && !sale.reedition && (
        <SaleClosingProfile saleId={saleId} clientReference={sale.clientReference} />
      )}

      <div className="space-y-2">
        {card && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={withBalance} onCheckedChange={(checked) => setWithBalance(checked === true)} />
            Comprovante com o saldo do cartão fidelidade
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {desk && (
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-2"
              onClick={() => void sendReceiptToPrinter(receipt)}
            >
              <Printer className="h-4 w-4" aria-hidden /> Imprimir
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 gap-2"
            onClick={() => useReceiptShare.getState().show(receipt, sale.customer?.phone ?? null)}
          >
            <Share2 className="h-4 w-4" aria-hidden /> Compartilhar
          </Button>
          {customerId !== null && card && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 gap-2"
              onClick={() => {
                onNewSale();
                showStatement(customerId);
              }}
            >
              <ScrollText className="h-4 w-4" aria-hidden /> Extrato
            </Button>
          )}
        </div>
      </div>

      <Button type="button" autoFocus className="h-14 w-full gap-3 text-lg font-bold" onClick={onNewSale}>
        Nova venda
        {desk && (
          <kbd className="rounded border border-current/30 px-1.5 py-0.5 text-xs font-semibold opacity-80">
            Enter
          </kbd>
        )}
      </Button>
    </div>
  );
}
