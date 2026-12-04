import { CopyPlus, Flame, Minus, PackagePlus, Sparkles, Sprout, TrendingUp, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { marginPercent } from "@workspace/core";
import type {
  ProductActionCode,
  ProductPerformanceClass,
  ProductPerformanceItemDto,
  ProductPerformanceParametersDto,
  ProductScoreBreakdownDto,
} from "@workspace/api-client-react";
import type { BiTone } from "@/lib/bi-tone";

/**
 * O vocabulário da tela: como cada faixa e cada ação se chamam, com que cor e
 * com que ícone aparecem.
 *
 * As cores saem de `@/lib/bi-tone`, que é a paleta comum das três telas de BI —
 * verde é positivo, âmbar é atenção, vermelho é negativo, cinza é "não dá para
 * julgar". Cor e ícone andam sempre juntos: cor sozinha some para quem não
 * distingue verde de âmbar e some para todo mundo numa impressão em preto e
 * branco, e esta é uma tela que se imprime para levar ao balcão.
 *
 * A faixa do meio ("Regular") fica sem cor de propósito.
 */

type Descricao = {
  rotulo: string;
  tom: BiTone;
  icone: LucideIcon;
  /** Uma frase explicando a faixa — vai no `title` e no manual da tela. */
  explicacao: string;
};

export const CLASS_INFO: Record<ProductPerformanceClass, Descricao> = {
  Standout: {
    rotulo: "Destaque",
    tom: "bom",
    icone: Sparkles,
    explicacao: "Nota 70 ou mais: vende com margem, lucro e regularidade acima da loja.",
  },
  Steady: {
    rotulo: "Regular",
    tom: "neutro",
    icone: Minus,
    explicacao: "Nota de 40 a 69: vende, sem puxar nem atrapalhar o resultado.",
  },
  Weak: {
    rotulo: "Fraco",
    tom: "atencao",
    icone: TrendingUp,
    explicacao: "Nota abaixo de 40: vendeu, mas fica atrás da loja em margem, lucro ou regularidade.",
  },
  Stalled: {
    rotulo: "Parado",
    tom: "ruim",
    icone: XCircle,
    explicacao:
      "Tinha estoque e não vendeu nenhuma unidade no período. A nota é zero — ela mede venda, e não houve.",
  },
  New: {
    rotulo: "Novo",
    tom: "mudo",
    icone: Sprout,
    explicacao: "Entrou há poucos dias e nunca vendeu — ainda não teve chance, e fica fora dos rankings.",
  },
  None: {
    rotulo: "—",
    tom: "mudo",
    icone: Minus,
    explicacao: "Sem classificação.",
  },
};

export const ACTION_INFO: Record<ProductActionCode, Descricao> = {
  RaisePrice: {
    rotulo: "Subir preço",
    tom: "atencao",
    icone: TrendingUp,
    explicacao:
      "Produto bom vendendo com margem apertada. O preço é que está errado — e corrigi-lo rende sem depender de vender mais nada.",
  },
  Restock: {
    rotulo: "Repor",
    tom: "atencao",
    icone: PackagePlus,
    explicacao:
      "Produto bom cujo saldo acaba antes da próxima compra. Faltar aqui custa a venda que já estava acontecendo.",
  },
  Replicate: {
    rotulo: "Comprar semelhantes",
    tom: "bom",
    icone: CopyPlus,
    explicacao:
      "Gira acima da loja com margem saudável. É o perfil que vale procurar de novo no fornecedor — mais do mesmo, e parecidos.",
  },
  Burn: {
    rotulo: "Queimar estoque",
    tom: "ruim",
    icone: Flame,
    explicacao:
      "Prende dinheiro, gira abaixo da loja e o saldo dá para mais de um ano. Baixe o preço, monte combo, leve para promoção — o objetivo é virar caixa.",
  },
  None: {
    rotulo: "Manter",
    tom: "mudo",
    icone: Minus,
    explicacao: "Nada a decidir agora sobre este produto.",
  },
};

/** A margem que a linha mostra, e de onde ela veio. */
export type MargemDaLinha = {
  /** Em pontos percentuais. Nulo quando o produto não tem preço para dividir. */
  valor: number | null;
  /** Veio da última entrada de estoque, e não do que foi vendido no período. */
  deEntrada: boolean;
};

/**
 * A margem da linha: a REALIZADA para quem vendeu, a de ENTRADA para quem não.
 *
 * <b>São duas perguntas diferentes</b>, e a coluna responde a que tem resposta.
 * Quem vendeu tem margem realizada — lucro sobre faturamento —, e é ela que diz
 * o que o produto rendeu de verdade. Quem não vendeu não tem nenhuma, e a coluna
 * mostrava "—" em quase toda a lista dos piores, que é só produto parado.
 *
 * Justamente ali a pergunta "quanto de espaço eu tenho para dar desconto" é a
 * que decide se dá para queimar o estoque, e ela se responde pelo preço de hoje
 * contra o custo da <b>última entrada</b> — que é o que o
 * <c>CostPrice</c> do produto guarda (ver <c>InventoryService</c>, que documenta
 * isso para não multiplicá-lo pelo saldo inteiro).
 *
 * A linha marca qual das duas está mostrando. Misturar os dois números sem dizer
 * qual é qual faria a coluna mentir em silêncio na metade das linhas.
 */
export function margemDaLinha(produto: ProductPerformanceItemDto): MargemDaLinha {
  if (produto.units > 0) return { valor: produto.margin, deEntrada: false };
  return { valor: marginPercent(produto.costPrice, produto.price), deEntrada: true };
}

/**
 * A nota com uma casa decimal.
 *
 * A casa não é enfeite: ela É a ordem. A nota posiciona o produto no ranking, e
 * duas linhas seguidas exibindo "41" e "41" estão de fato em 41,4 e 40,6 —
 * arredondar para inteiro esconderia justamente o que decidiu qual delas vem
 * primeiro, e a lista pareceria desordenada.
 */
export function formatScore(nota: number): string {
  return nota.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * Um peso da nota com até uma casa: `0.3571` vira "35,7%".
 *
 * Inteiro não serve desde 04/12/2026: os três pesos de hoje (25/25/20
 * renormalizados) arredondados dariam 36% + 36% + 29% = 101%, e a explicação
 * da nota somaria mais que a nota.
 */
export function formatWeight(fracao: number): string {
  return `${(fracao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** Uma parcial da nota, com o peso com que ela entra na média. */
export type ComponenteDaNota = { nome: string; valor: number; peso: number };

/**
 * As parciais que ENTRAM na nota, na ordem da média.
 *
 * O filtro é o PESO que o servidor mandou, e não uma lista escrita aqui. Desde
 * 04/12/2026 giro, capital e liquidez viajam com peso zero: mostrá-los na conta
 * por extenso faria o produto parecer punido por um estoque que não pesa mais —
 * e o dia em que um peso voltar, a tela acompanha sem mudar uma linha.
 */
export function componentesDaNota(
  parciais: ProductScoreBreakdownDto,
  parameters: ProductPerformanceParametersDto,
): ComponenteDaNota[] {
  return [
    { nome: "Giro", valor: parciais.turnover, peso: parameters.turnoverWeight },
    { nome: "Margem", valor: parciais.margin, peso: parameters.marginWeight },
    { nome: "Resultado", valor: parciais.result, peso: parameters.resultWeight },
    { nome: "Constância", valor: parciais.consistency, peso: parameters.consistencyWeight },
    { nome: "Capital", valor: parciais.capital, peso: parameters.capitalWeight },
    { nome: "Liquidez", valor: parciais.liquidity, peso: parameters.liquidityWeight },
  ].filter((componente) => componente.peso > 0);
}

/**
 * A cor da nota, na mesma escala de tom da faixa.
 *
 * Sai dos MESMOS cortes que o backend usa para classificar (70 e 40), e não de
 * uma régua própria da tela: dois cortes diferentes fariam a pílula verde
 * aparecer ao lado do rótulo "Regular".
 */
export function tomDaNota(nota: number, standout: number, steady: number): BiTone {
  if (nota >= standout) return "bom";
  if (nota >= steady) return "neutro";
  if (nota > 0) return "atencao";
  return "ruim";
}

/**
 * A cobertura de estoque em palavras: "acaba em 5 dias", "3 meses", "mais de 2
 * anos".
 *
 * Um número cru de dias é preciso e ilegível — "1.035 dias" não se compara com
 * "próxima compra" de cabeça. É a mesma tradução que o relatório de estoque
 * baixo faz na coluna "Dura".
 */
export function coberturaLegivel(dias: number | null | undefined, estoque: number): string {
  if (estoque <= 0) return "esgotado";
  if (dias == null) return "sem giro";
  if (dias < 1) return "acaba hoje";
  return duracaoLegivel(dias);
}

/**
 * Há quanto tempo o produto não vende, em palavras — a coluna dos parados.
 *
 * Ausente é "nunca vendeu", e não "0 dias": a API omite o campo de quem não tem
 * venda nenhuma na história, e é justamente o caso mais grave da lista.
 */
export function semVenderLegivel(dias: number | null | undefined): string {
  if (dias == null) return "nunca vendeu";
  return `há ${duracaoLegivel(dias)}`;
}

/** Dias em dias, meses ou anos — a mesma escala nas duas colunas de tempo. */
export function duracaoLegivel(dias: number): string {
  if (dias <= 60) return `${Math.round(dias)} dias`;
  if (dias <= 720) return `${Math.round(dias / 30)} meses`;
  return `${(dias / 365).toFixed(1)} anos`;
}

/** Cobertura curta é atenção; cobertura de mais de um ano é dinheiro dormindo. */
export function tomDaCobertura(
  dias: number | null | undefined,
  estoque: number,
  curta: number,
  excessiva: number,
): BiTone {
  if (estoque <= 0) return "atencao";
  if (dias == null) return "ruim";
  if (dias <= curta) return "atencao";
  if (dias >= excessiva) return "ruim";
  return "neutro";
}
