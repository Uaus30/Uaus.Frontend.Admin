import type { MouseEvent } from "react";

/**
 * `onMouseDown` dos botões do balcão: o clique age, e o cursor fica no campo do
 * leitor.
 *
 * O leitor de código digita no campo focado e termina com Enter. Com o cursor no
 * botão, os números do próximo bipe se perdem e o Enter aciona o botão DE NOVO:
 * no "+" do carrinho, o produto anterior ganhava uma unidade e o produto bipado
 * não entrava na venda (corrigido em 26/12/2026).
 *
 * O campo do leitor é o marcado com `data-scanner-field` — a busca do balcão ou,
 * dentro de um diálogo, o campo de produto dele. Levar o cursor até lá também
 * aplica o preço que estava sendo digitado numa linha, que grava ao perder o
 * cursor.
 *
 * No celular nenhum campo é marcado, e o clique segue o caminho normal: lá não há
 * leitor de mão, e focar a busca abriria o teclado por cima da tela.
 */
export function keepScannerFocus(event: MouseEvent<HTMLElement>): void {
  const scope = event.currentTarget.closest('[role="dialog"]') ?? document;
  const field = scope.querySelector<HTMLElement>("[data-scanner-field]");
  if (!field) return;

  event.preventDefault();
  field.focus();
}
