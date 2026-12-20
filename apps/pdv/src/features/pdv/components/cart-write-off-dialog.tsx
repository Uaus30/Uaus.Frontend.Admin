import { ArrowLeft, FileText, Loader2, PackageMinus } from "lucide-react";
import {
  SELECTABLE_STOCK_WRITE_OFF_REASONS,
  STOCK_WRITE_OFF_REASON_LABEL,
} from "@workspace/api-client-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Label, cn } from "@workspace/ui";
import { useCartWriteOff } from "../hooks/use-cart-write-off";

/**
 * "Não é venda? Registrar como baixa": a porta da baixa pelo carrinho, no
 * pagamento. Era texto cinza sublinhado, discreto de propósito para não disputar o
 * olho com o "Confirmar Pagamento" — e por isso o operador não a via (pedido do
 * dono, 20/12/2026). Agora é um botão em azul, a mesma cor da tela da baixa e que
 * nenhum botão do pagamento usa, sem chegar ao tamanho do confirmar. O outro caminho
 * é o botão BAIXA das Ações da venda.
 */
export function CartWriteOffLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex cursor-pointer items-center gap-1.5 self-start rounded-md border border-sky-500/50 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-500/20 dark:text-sky-400"
    >
      <PackageMinus aria-hidden className="h-3.5 w-3.5" /> Não é venda? Registrar como baixa
    </button>
  );
}

type CartWriteOffDialogProps = {
  open: boolean;
  /** O rótulo do voltar: "Voltar ao pagamento" (pelo checkout) ou "Voltar à venda" (pelas Ações da venda). */
  backLabel?: string;
  /** O voltar: a tela de onde veio volta, com o carrinho intacto. */
  onBack: () => void;
  /** Fechar (X, Esc): volta ao carrinho, como o fechar do pagamento. */
  onClose: () => void;
  /** Baixa registrada e carrinho esvaziado: o cursor volta para a busca. */
  onDone?: () => void;
};

/**
 * A baixa pelo carrinho (06/12/2026, pedido do dono): troca a tela do pagamento
 * pelo motivo, a observação e o "Confirmar baixa" — em azul, cor que nenhum
 * botão do pagamento usa (o laranja da marca e o âmbar ficam perto demais), para
 * ninguém confirmar uma achando que é a outra.
 *
 * A regra mora em `useCartWriteOff`; aqui fica a tela.
 */
export function CartWriteOffDialog({
  open,
  backLabel = "Voltar ao pagamento",
  onBack,
  onClose,
  onDone,
}: CartWriteOffDialogProps) {
  const writeOff = useCartWriteOff({ onDone });
  const { lines, shortages, leftOut, reason, online, saving } = writeOff;

  // Sair da tela esquece a escolha: ao voltar, o motivo começa sem marca de novo.
  const back = () => {
    writeOff.reset();
    onBack();
  };
  const close = () => {
    writeOff.reset();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden border-border bg-card p-0 shadow-2xl sm:max-w-[560px]">
        <div className="shrink-0 border-b border-sky-500/30 bg-sky-500/10 p-5 pr-12">
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold">
            <PackageMinus className="h-5 w-5 text-sky-700 dark:text-sky-400" /> Registrar como baixa
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Não é venda: não entra no caixa nem gera comprovante.
          </DialogDescription>
        </div>

        {/* Rolagem nativa: `ScrollArea` dentro de diálogo com `max-h` corta
            (armadilha 7 do CLAUDE.md do front). */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <section aria-label="Itens da baixa">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sai do estoque · {writeOff.totalQuantity} unidade(s)
            </p>
            <ul className="divide-y divide-border/60 rounded-lg border border-border/60">
              {lines.map((line) => {
                const short = line.quantity > line.availableStock;
                return (
                  <li
                    key={line.productId}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate font-medium">{line.name}</span>
                    <span
                      className={cn(
                        "shrink-0 font-mono",
                        short ? "font-bold text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {line.quantity} un{short ? ` · estoque ${line.availableStock}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
            {shortages.length > 0 && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
                Há quantidade acima do estoque. Volte ao carrinho e ajuste antes da baixa.
              </p>
            )}
          </section>

          {leftOut && (
            <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {leftOut}
            </p>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Motivo {reason === null && <span className="normal-case tracking-normal">— escolha um</span>}
            </p>
            {/* Inventário não aparece: ele é gerado só pela importação da
                contagem, o único caminho autorizado a baixar acima do saldo. */}
            <div role="radiogroup" aria-label="Motivo da baixa" className="grid grid-cols-3 gap-2">
              {SELECTABLE_STOCK_WRITE_OFF_REASONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={reason === option}
                  onClick={() => writeOff.setReason(option)}
                  className={cn(
                    "h-11 cursor-pointer rounded-lg border text-sm font-semibold transition-colors",
                    reason === option
                      ? "border-sky-700 bg-sky-700 text-white"
                      : "border-border bg-background hover:bg-muted/50",
                  )}
                >
                  {STOCK_WRITE_OFF_REASON_LABEL[option]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="cartWriteOffNotes"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              <FileText className="h-4 w-4" /> Observação (opcional)
            </Label>
            <textarea
              id="cartWriteOffNotes"
              value={writeOff.notes}
              onChange={(event) => writeOff.setNotes(event.target.value)}
              placeholder="O que aconteceu com a mercadoria..."
              className="min-h-[64px] w-full resize-none rounded-lg border border-input bg-background/50 p-3 text-sm outline-none transition-colors focus:border-primary"
            />
          </div>

          {!online && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-700 dark:text-amber-400">
              Sem conexão: a baixa fica na fila local, já descontada do estoque local, e sobe quando o
              servidor voltar.
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/50 bg-muted/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button variant="ghost" className="cursor-pointer gap-1.5" onClick={back}>
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Button>
          <Button
            className="cursor-pointer gap-2 bg-sky-700 font-bold text-white hover:bg-sky-700/90"
            onClick={() => void writeOff.confirm()}
            disabled={!writeOff.canConfirm}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageMinus className="h-4 w-4" />}
            Confirmar baixa
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
