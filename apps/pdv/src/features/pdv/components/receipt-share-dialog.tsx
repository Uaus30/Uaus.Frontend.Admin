import { useRef, type ReactNode } from "react";
import { Copy, Download, Loader2, MessageCircle, Share2 } from "lucide-react";
import { formatPhone } from "@workspace/core";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, cn } from "@workspace/ui";
import { usePdvScreen } from "@/hooks/use-pdv-screen";
import { toWhatsappNumber } from "@/lib/whatsapp";
import { useOfflineStore } from "@/stores/use-offline-store";
import { useReceiptImage } from "../hooks/use-receipt-image";
import { useReceiptShare, type ReceiptShareRequest } from "../hooks/use-receipt-share";
import { useReceiptShareActions } from "../hooks/use-receipt-share-actions";
import { useSaleClosing } from "../hooks/use-sale-closing";
import { useTypeAhead } from "../hooks/use-type-ahead";
import { planShareActions, type ShareAction } from "../lib/receipt-image-share";

/**
 * O comprovante compartilhado como IMAGEM (06/12/2026; texto desde 07/10/2026).
 *
 * Pedido do dono: o comprovante do WhatsApp com cara de cupom bem formatado —
 * letra grande, ícones, a logo e o papel com textura —, no lugar do texto
 * corrido. A imagem é desenhada aqui no aparelho (`renderReceiptImage`), sem
 * internet, e o diálogo mostra a prévia antes de mandar.
 *
 * Abre pelo "Compartilhar" da tela de encerramento e pela reimpressão do
 * histórico no celular (`useReceiptPrinter`). Nada é mandado sozinho. Os botões
 * mudam com o aparelho (`planShareActions`): no celular, a folha de
 * compartilhar do sistema; no computador, copiar a imagem e abrir a conversa
 * do cliente, onde o operador cola. "Enviar como texto" continua, de plano B.
 *
 * **O teclado segue a regra da tela de encerramento** (revisão de 06/12/2026):
 * Enter é "Nova venda" — fecha este diálogo e a tela de baixo — e o que for
 * digitado ou bipado vai para a busca (`useTypeAhead`). Ao abrir, o foco fica
 * no diálogo, não num botão. Sem isso, o Enter dado para a próxima venda
 * mandava o comprovante em texto (o botão que o Radix focava enquanto a imagem
 * montava), e o bipe do cliente seguinte, com o foco no "Copiar", copiava de
 * novo e abria outra conversa com o cliente anterior.
 */
export function ReceiptShareDialog({ onTypeAhead, onClosed }: ReceiptShareDialogProps = {}) {
  const request = useReceiptShare((state) => state.request);
  const open = useReceiptShare((state) => state.open);
  const seq = useReceiptShare((state) => state.seq);
  const close = useReceiptShare((state) => state.close);
  const content = useRef<HTMLDivElement>(null);
  const toNextSale = useRef(false);

  const leaveForNextSale = () => {
    toNextSale.current = true;
    close();
    useSaleClosing.getState().close();
  };
  const typeAhead = useTypeAhead({
    active: open,
    onForward: (text, submit) => {
      leaveForNextSale();
      onTypeAhead?.(text, submit);
    },
    onEnter: leaveForNextSale,
  });

  return (
    <Dialog open={open && request !== null} onOpenChange={(next) => !next && close()}>
      <DialogContent
        ref={content}
        className="flex max-h-[96dvh] flex-col gap-3 border-border bg-card p-5 shadow-2xl outline-none sm:max-w-[440px]"
        onKeyDownCapture={typeAhead}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          toNextSale.current = false;
          content.current?.focus();
        }}
        // Rumo à próxima venda, o cursor vai para a busca; senão o foco volta ao
        // "Compartilhar", que já saiu da tela junto com o encerramento.
        onCloseAutoFocus={(event) => {
          if (!toNextSale.current) return;
          toNextSale.current = false;
          event.preventDefault();
          onClosed?.();
        }}
      >
        {request && <ReceiptShareContent key={seq} request={request} onDone={close} />}
      </DialogContent>
    </Dialog>
  );
}

interface ReceiptShareDialogProps {
  /** O que foi digitado ou bipado com o diálogo aberto: vai para a busca. */
  onTypeAhead?: (text: string, submit: boolean) => void;
  /** Devolve o cursor à busca quando o diálogo fecha rumo à próxima venda. */
  onClosed?: () => void;
}

function ReceiptShareContent({ request, onDone }: { request: ReceiptShareRequest; onDone: () => void }) {
  const { receipt, customerPhone: phone } = request;
  const desk = usePdvScreen() === "desk";
  const online = useOfflineStore((state) => state.online);
  const image = useReceiptImage(receipt);
  const actions = useReceiptShareActions({ receipt, phone, blob: image.blob, onDone });
  const plan = planShareActions({
    desk,
    ready: image.status === "ready",
    canShare: actions.canShare,
    canCopy: actions.canCopy,
  });
  const toCustomer = toWhatsappNumber(phone) !== null;

  const buttons: Record<ShareAction, { icon: ReactNode; label: string; run: () => void }> = {
    share: { icon: <Share2 className="h-5 w-5" />, label: "Enviar imagem", run: () => void actions.share() },
    copy: {
      icon: <Copy className="h-5 w-5" />,
      label: "Copiar e abrir o WhatsApp",
      run: () => void actions.copy(),
    },
    download: { icon: <Download className="h-4 w-4" />, label: "Baixar imagem", run: actions.download },
    text: { icon: <MessageCircle className="h-4 w-4" />, label: "Enviar como texto", run: actions.sendText },
  };

  return (
    <>
      <DialogTitle className="font-display text-xl font-bold">
        Comprovante da venda {receipt.saleId}
      </DialogTitle>
      <DialogDescription>
        {toCustomer
          ? `Para a conversa com ${formatPhone(phone ?? "")}.`
          : "O WhatsApp vai perguntar para quem mandar."}
        {!online && " Sem internet, o WhatsApp envia quando a conexão voltar."}
      </DialogDescription>

      {/* Rolagem nativa, não ScrollArea: dentro de diálogo com max-h ele corta
          em vez de rolar (armadilha 7 do CLAUDE.md do front). */}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-[#fff1e3]">
        {image.status === "ready" && (
          <img src={image.url} alt={`Comprovante da venda ${receipt.saleId}`} className="block w-full" />
        )}
        {(image.status === "loading" || image.status === "idle") && (
          <p className="flex h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Montando a imagem…
          </p>
        )}
        {image.status === "error" && (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Não deu para montar a imagem neste aparelho. O comprovante vai como texto.
          </p>
        )}
      </div>

      {actions.feedback && (
        <p
          role="status"
          className={cn(
            "rounded-lg px-3 py-2 text-sm font-medium",
            actions.feedback.tone === "success"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "bg-destructive/10 text-destructive",
          )}
        >
          {actions.feedback.text}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {plan.map((action, index) => {
          const button = buttons[action];
          return (
            <Button
              key={action}
              type="button"
              variant={index === 0 ? "default" : "outline"}
              className={cn(
                "gap-2",
                index === 0
                  ? "h-12 bg-emerald-600 text-base font-bold text-white hover:bg-emerald-700"
                  : "h-10",
              )}
              onClick={button.run}
            >
              {button.icon} {button.label}
            </Button>
          );
        })}
        <Button type="button" variant="ghost" className="h-10" onClick={onDone}>
          Fechar
        </Button>
      </div>
    </>
  );
}
