import { useMemo, useState } from "react";
import type { ReceiptData } from "@workspace/receipt";
import { openWhatsappReceipt } from "@/lib/whatsapp";
import {
  canCopyImage,
  canShareImage,
  copyImage,
  downloadImage,
  openWhatsappChat,
  receiptImageFile,
  shareImage,
} from "../lib/receipt-image-share";

/** O recado depois de um botão: deu certo (e o que fazer agora) ou não deu. */
export type ShareFeedback = { tone: "success" | "error"; text: string } | null;

type Options = {
  receipt: ReceiptData;
  phone: string | null;
  /** A imagem pronta, ou `null` enquanto monta ou se falhou. */
  blob: Blob | null;
  /** Fecha o diálogo: o comprovante foi embora. */
  onDone: () => void;
};

/**
 * O que cada botão do diálogo do comprovante faz (06/12/2026).
 *
 * Copiar é o único que não fecha o diálogo: o operador ainda vai colar a
 * imagem na conversa que acabou de abrir, e o recado "cole com Ctrl+V" tem de
 * continuar na tela. A cópia vem ANTES de abrir o WhatsApp — com a aba nova na
 * frente, o navegador recusa escrever na área de transferência.
 */
export function useReceiptShareActions({ receipt, phone, blob, onDone }: Options) {
  const [feedback, setFeedback] = useState<ShareFeedback>(null);
  const file = useMemo(() => (blob ? receiptImageFile(blob, receipt.saleId) : null), [blob, receipt.saleId]);

  const share = async () => {
    if (!file) return;
    try {
      if (await shareImage(file)) onDone();
    } catch {
      setFeedback({ tone: "error", text: "O aparelho não abriu o compartilhamento. Use Baixar imagem." });
    }
  };

  const copy = async () => {
    if (!blob) return;
    try {
      await copyImage(blob);
    } catch {
      setFeedback({ tone: "error", text: "O navegador não deixou copiar a imagem. Use Baixar imagem." });
      return;
    }
    openWhatsappChat(phone);
    setFeedback({
      tone: "success",
      text: "Imagem copiada. Na conversa do WhatsApp, cole com Ctrl+V e envie.",
    });
  };

  const download = () => {
    if (!blob) return;
    downloadImage(blob, receipt.saleId);
    setFeedback({ tone: "success", text: "Imagem salva na pasta de downloads." });
  };

  const sendText = () => {
    openWhatsappReceipt(receipt, phone);
    onDone();
  };

  return {
    feedback,
    canShare: file !== null && canShareImage(file),
    canCopy: canCopyImage(),
    share,
    copy,
    download,
    sendText,
  };
}
