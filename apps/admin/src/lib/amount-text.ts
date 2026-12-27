/**
 * O que um campo de valor em reais aceita enquanto se digita: dígito, ponto e
 * vírgula, com uma vírgula só.
 *
 * **O ponto fica como foi digitado.** Até 26/12/2026 o campo de dinheiro o
 * trocava por vírgula na hora: "1.500" virava "1,500" e gravava R$ 1,50. Quem
 * decide se o ponto é milhar ("1.500") ou decimal ("10.50") é o `parseAmount` do
 * core, a mesma leitura do caixa e do fechamento.
 */
export function sanitizeAmountText(raw: string): string {
  const [integer, ...decimals] = raw.replace(/[^\d.,]/g, "").split(",");
  return decimals.length === 0 ? integer : `${integer},${decimals.join("")}`;
}
