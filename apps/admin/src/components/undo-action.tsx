import { ToastAction, type ToastActionElement } from "@workspace/ui";

/**
 * Quanto o aviso com "Desfazer" fica na tela. O padrão do aviso de sucesso é 3 s —
 * no smoke de 23/10/2026 ele sumia antes de dar tempo de ler e achar o botão.
 */
export const UNDO_TOAST_MS = 8000;

/**
 * O botão "Desfazer" de um aviso (concluir tarefa, responder uma ideia do Início).
 * Mora num `.tsx` próprio porque os hooks (`.ts`) não escrevem JSX, e o tipo do
 * `action` do aviso só aceita o elemento como o JSX o cria.
 *
 * @param altText O que o leitor de tela lê ("Reabrir a tarefa").
 */
export function undoAction(altText: string, onClick: () => void): ToastActionElement {
  return (
    <ToastAction altText={altText} onClick={onClick}>
      Desfazer
    </ToastAction>
  );
}
