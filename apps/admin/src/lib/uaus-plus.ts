import { CORE_LINE_PRICE, formatCurrency } from "@workspace/core";

/**
 * A pergunta de preço acima de R$ 30 (29/11/2026).
 *
 * Até essa data a loja tinha teto de R$ 30 e o salvar recusava. O dono tirou o
 * teto para a parede Uaus+ (peças de até ~R$ 200), e o número virou régua. Onde o
 * preço passa a valer no cadastro na hora — o editor de produto, a célula de
 * preço da listagem, o recebimento da compra e a entrada de estoque — é PERGUNTA;
 * na compra, onde o preço ainda é sugestão, é aviso em linha. É trava contra erro
 * de digitação (29,90 virando 299,00), não contra o preço. O preço que o produto
 * já tinha não pergunta de novo (exceto no editor, que não guarda o preço salvo).
 *
 * A Uaus+ é uma etiqueta pública chamada "Uaus+": é ela que põe a fita no card do
 * site e junta os produtos no relatório da etiqueta. Por isso o texto lembra de
 * marcá-la — o preço sozinho não diz que o produto é da Uaus+.
 */
export const UAUS_PLUS_TAG_NAME = "Uaus+";

/** Os textos do `ConfirmDialog` da pergunta. */
export function aboveCoreLineQuestion(price: number | null) {
  const valor = price !== null && price > 0 ? formatCurrency(price) : "O preço";
  return {
    title: "Preço acima de R$ 30",
    description:
      `${valor} passa de ${formatCurrency(CORE_LINE_PRICE)}, o preço da linha Máximo 30. ` +
      `Este produto é da Uaus+? Se for, grave e marque a etiqueta "${UAUS_PLUS_TAG_NAME}" ` +
      "no produto, para ele aparecer com a fita no site.",
    confirmLabel: "Sim, é Uaus+",
    cancelLabel: "Revisar o preço",
  };
}

/** O aviso em linha, onde o preço ainda é sugestão (compra) ou não há diálogo (entrada). */
export const ABOVE_CORE_LINE_NOTICE = `Acima de R$ 30: preço de Uaus+. Confira o valor e marque a etiqueta "${UAUS_PLUS_TAG_NAME}" no produto.`;
