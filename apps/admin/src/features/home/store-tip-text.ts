import { formatCurrency, formatQuantity } from "@workspace/core";
import type { StoreTipDto, StoreTipProductDto, StoreTipsDto } from "@workspace/api-client-react";
import { catalogForProductPath } from "@/features/marketing-catalog/catalog-route";
import { promotionCreateForProductPathname } from "@/features/promotions/promotion-route";
import { newPurchaseForProductPath } from "@/features/purchases/purchases-route";
import { stockCountPathname } from "@/features/stock-count/stock-count-route";

/** Um pedaço da frase: texto corrido, ou um produto (que a tela vira link). */
export type TipTextPart = string | StoreTipProductDto;

/** Uma sugestão pronta para a tela: o que fazer, por quê e onde se faz. */
export interface StoreTipText {
  /** O tipo em duas ou três palavras, acima da frase. */
  label: string;
  headline: TipTextPart[];
  /** Os números que justificam a sugestão. */
  reason: string;
  action: { label: string; href: string };
}

/** As janelas em que os números da sugestão foram contados. */
type TipWindows = Pick<StoreTipsDto, "salesWindowDays" | "recentWindowDays">;

/** "1 dia", "40 dias" — o número já no formato da loja. */
function count(value: number, singular: string, plural: string): string {
  return `${formatQuantity(value)} ${value === 1 ? singular : plural}`;
}

const days = (value: number) => count(value, "dia", "dias");
const units = (value: number) => count(value, "unidade", "unidades");
const sales = (value: number) => count(value, "venda", "vendas");

/** O caminho do detalhe do produto, relativo ao roteador da SPA. */
export function tipProductPath(product: StoreTipProductDto): string {
  return `/produtos/${product.productGroupId}/detalhes`;
}

function idleReason(tip: StoreTipDto): string {
  const idle = days(tip.daysWithoutSales ?? 0);
  return tip.neverSold ? `Está há ${idle} na loja e ainda não vendeu` : `Não vende há ${idle}`;
}

/**
 * A frase de uma sugestão da tela inicial (23/12/2026). As frases são as que o dono
 * escreveu no pedido; os números vêm do servidor.
 *
 * Devolve `null` para um tipo que esta versão do admin não conhece: a API publica
 * antes do front, e o PWA pode ficar dias numa versão velha. A caixa pula a
 * sugestão em vez de mostrar uma frase pela metade.
 */
export function describeStoreTip(tip: StoreTipDto, windows: TipWindows): StoreTipText | null {
  const { product } = tip;
  const seeProduct = { label: "Ver produto", href: tipProductPath(product) };
  const stock = tip.stock ?? 0;

  switch (tip.kind) {
    case "StoppedSelling":
      return {
        label: "Sumiu das vendas",
        headline: [
          "O produto ",
          product,
          ` vendia bem e parou de vender há ${days(tip.daysWithoutSales ?? 0)}. Verifique o estoque ou o lugar dele na prateleira.`,
        ],
        reason: `Antes de parar foram ${sales(tip.salesCount ?? 0)} em ${days(windows.salesWindowDays)}. O sistema mostra ${units(stock)} em estoque.`,
        action: { label: "Conferir estoque", href: stockCountPathname(product.productGroupId) },
      };

    case "PlaceTogether":
      if (!tip.companion) return null;
      return {
        label: "Dupla que combina",
        headline: [
          "O produto ",
          product,
          " costuma ser vendido junto com o produto ",
          tip.companion,
          ". Deixe os dois próximos na prateleira.",
        ],
        reason: `Saíram juntos em ${formatQuantity(tip.togetherCount ?? 0)} das ${sales(tip.salesCount ?? 0)} do primeiro, nos últimos ${days(windows.salesWindowDays)}.`,
        action: seeProduct,
      };

    case "MoveShelf":
      return {
        label: "Troca de lugar",
        headline: ["Troque de lugar o produto ", product, " para tentar aumentar as vendas dele."],
        reason:
          `${idleReason(tip)}, enquanto a categoria ${tip.categoryName ?? "dele"} vendeu ` +
          `${units(tip.categoryUnitsSold ?? 0)} em ${days(windows.recentWindowDays)}.`,
        action: seeProduct,
      };

    case "Promotion":
      return {
        label: "Hora da promoção",
        headline: ["Coloque o produto ", product, " em promoção para recuperar o valor investido."],
        reason:
          `${idleReason(tip)}: são ${formatCurrency(tip.stockCost ?? 0)} parados em ${units(stock)}. ` +
          `Dá para descontar até ${formatQuantity(tip.safeDiscountPercent ?? 0)}% sem vender abaixo do custo.`,
        action: {
          label: "Criar promoção",
          href: promotionCreateForProductPathname(product.productGroupId, product.name),
        },
      };

    case "Advertise":
      return {
        label: "Merece destaque",
        headline: ["Aumente a divulgação do produto ", product, " para tentar aumentar as vendas dele."],
        reason:
          `Teve ${sales(tip.salesCount ?? 0)} em ${days(windows.salesWindowDays)}, com ` +
          `${formatQuantity(Math.round(tip.marginPercentage ?? 0))}% de margem e ${units(stock)} para vender. ` +
          "O banner de destaque fica no menu ⋮ do produto.",
        action: seeProduct,
      };

    case "NewArrival":
      return {
        label: "Novidade na loja",
        headline: ["Apresente a novidade ", product, " aos clientes: ela espera a primeira venda."],
        reason:
          `${tip.daysInStore ? `Chegou há ${days(tip.daysInStore)}` : "Chegou hoje"}, com ${units(stock)}. ` +
          "Que tal colocar no próximo catálogo?",
        action: {
          label: "Montar catálogo",
          href: catalogForProductPath(product.productGroupId, product.name),
        },
      };

    case "RestockChampion":
      return {
        label: "Campeão de lucro",
        headline: [
          "Reponha o produto ",
          product,
          stock > 0
            ? ": é um dos que mais dão lucro e está acabando."
            : ": é um dos que mais dão lucro e acabou.",
        ],
        reason:
          `Deu ${formatCurrency(tip.profit ?? 0)} de lucro em ${days(windows.recentWindowDays)}` +
          (stock > 0 ? ` e só tem ${units(stock)} em estoque.` : " e está sem estoque."),
        action: tip.restockProductId
          ? { label: "Fazer pedido", href: newPurchaseForProductPath(tip.restockProductId) }
          : seeProduct,
      };

    default:
      return null;
  }
}
