import { fireEvent } from "@testing-library/react";

/**
 * Clique com o efeito que o jsdom não imita: o `mousedown` leva o cursor para o
 * botão, a não ser que alguém cancele o padrão dele.
 *
 * É o que separa o "+" que segura o cursor na busca do que o deixa no botão — e
 * faz o bipe seguinte apertar o botão de novo. Só com `fireEvent.click` os dois
 * passariam no teste.
 */
export function clickLikeBrowser(button: HTMLElement): void {
  const allowed = fireEvent.mouseDown(button);
  if (allowed) button.focus();
  fireEvent.mouseUp(button);
  fireEvent.click(button);
}
