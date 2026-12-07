import { toWhatsappNumber } from "@/lib/whatsapp";

/**
 * As saídas da imagem do comprovante (06/12/2026), do jeito que cada aparelho
 * deixa.
 *
 * - **Celular:** a folha de compartilhar do sistema (`navigator.share` com o
 *   arquivo), que leva a imagem ao WhatsApp. Ela não escolhe o contato: quem
 *   escolhe é o operador, na lista do WhatsApp.
 * - **Computador:** copia a imagem e abre a conversa do cliente no WhatsApp; o
 *   operador cola (Ctrl+V). O WhatsApp não aceita imagem pelo link.
 * - **Sempre:** baixar o arquivo, e o texto antigo como plano B.
 */

/** "comprovante-venda-2582.png" — o nome que aparece no anexo do cliente. */
export function receiptImageFileName(saleId: number | string): string {
  return `comprovante-venda-${String(saleId).replace(/[^\w-]/g, "")}.png`;
}

/** O arquivo da imagem, pronto para a folha de compartilhar. */
export function receiptImageFile(blob: Blob, saleId: number | string): File {
  return new File([blob], receiptImageFileName(saleId), { type: "image/png" });
}

/** O aparelho manda arquivo pela folha de compartilhar do sistema. */
export function canShareImage(file: File): boolean {
  return typeof navigator.share === "function" && navigator.canShare?.({ files: [file] }) === true;
}

/** Abre a folha de compartilhar. Desistir dela não é erro: devolve `false`. */
export async function shareImage(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

/** O navegador copia imagem para a área de transferência. */
export function canCopyImage(): boolean {
  return typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";
}

/** Copia a imagem, para colar na conversa do WhatsApp. */
export async function copyImage(blob: Blob): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
}

/**
 * Abre a conversa do WhatsApp com o cliente, sem texto: a imagem vai colada.
 * Sem telefone confiável, o WhatsApp pergunta para quem mandar.
 */
export function openWhatsappChat(phone?: string | null): void {
  window.open(`https://wa.me/${toWhatsappNumber(phone) ?? ""}`, "_blank", "noopener");
}

/** Baixa a imagem com o nome do comprovante. */
export function downloadImage(blob: Blob, saleId: number | string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = receiptImageFileName(saleId);
  link.click();
  // O clique já pegou o endereço; soltar na hora cancelaria o download no Safari.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Um jeito de mandar a imagem, na ordem em que o diálogo mostra os botões. */
export type ShareAction = "share" | "copy" | "download" | "text";

/**
 * Os botões do diálogo, o primeiro em destaque.
 *
 * - **Celular:** a folha de compartilhar primeiro: é o caminho de um toque até
 *   o WhatsApp. **Computador:** copiar e abrir a conversa, porque a folha do
 *   Windows nem sempre lista o WhatsApp e o operador se perde nela.
 * - Baixar fica sempre, de plano B; e o texto antigo também, que sai mesmo
 *   quando a imagem não monta (`ready` falso).
 */
export function planShareActions(options: {
  desk: boolean;
  ready: boolean;
  canShare: boolean;
  canCopy: boolean;
}): ShareAction[] {
  if (!options.ready) return ["text"];
  const preferred: ShareAction[] = options.desk ? ["copy"] : ["share", "copy"];
  const available = preferred.filter((action) => (action === "share" ? options.canShare : options.canCopy));
  return [...available.slice(0, 1), "download", "text"];
}
