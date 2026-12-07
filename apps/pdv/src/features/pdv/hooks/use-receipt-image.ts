import { useEffect, useState } from "react";
import { renderReceiptImage, type ReceiptData } from "@workspace/receipt";

/** A logo colorida do próprio PDV, a mesma do ícone do app instalado. */
export const RECEIPT_IMAGE_LOGO_URL = "/images/logo-icon-192.png";

export type ReceiptImageState =
  | { status: "idle" | "loading" | "error"; blob: null; url: null }
  | { status: "ready"; blob: Blob; url: string };

type Rendered = { receipt: ReceiptData; blob: Blob; url: string } | { receipt: ReceiptData; failed: true };

/**
 * A imagem do comprovante, desenhada quando o diálogo pede (06/12/2026).
 *
 * Desenhar leva uns décimos de segundo (fonte, logo e a textura), por isso a
 * tela mostra "montando" e só libera os botões com a imagem pronta. O resultado
 * guarda de que comprovante ele é: trocado o comprovante, volta a "montando"
 * sem mostrar a imagem da venda anterior. O endereço da prévia é solto ao
 * trocar ou fechar — sem isso, cada venda compartilhada deixaria uma imagem de
 * ~0,5 MB presa na memória do caixa o dia inteiro.
 */
export function useReceiptImage(receipt: ReceiptData | null): ReceiptImageState {
  const [rendered, setRendered] = useState<Rendered | null>(null);

  useEffect(() => {
    if (!receipt) return;
    let cancelled = false;
    let url: string | null = null;
    renderReceiptImage(receipt, { logoUrl: RECEIPT_IMAGE_LOGO_URL, fontFamily: "Outfit" })
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setRendered({ receipt, blob, url });
      })
      .catch(() => {
        if (!cancelled) setRendered({ receipt, failed: true });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [receipt]);

  if (!receipt) return { status: "idle", blob: null, url: null };
  if (!rendered || rendered.receipt !== receipt) return { status: "loading", blob: null, url: null };
  if ("failed" in rendered) return { status: "error", blob: null, url: null };
  return { status: "ready", blob: rendered.blob, url: rendered.url };
}
