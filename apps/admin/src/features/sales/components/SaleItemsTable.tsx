import React from "react";
import { Loader2 } from "lucide-react";
import { formatCurrency, round2 } from "@workspace/core";
import { Badge } from "@workspace/ui";

/**
 * Um item da venda no recorte que o modal lê, seja qual for a origem: o detalhe
 * da API (`SaleItemDto`) ou a lista enriquecida da tela (`EnrichedSale`).
 * Estrutural de propósito, para o modal não ter que escolher entre os dois
 * tipos — nem cair no `any` que escolhia por ele.
 */
export type SaleDetailsItem = {
  id: number;
  productId: number;
  productName?: string | null;
  product?: { name?: string | null } | null;
  quantity: number;
  /** Preço unitário praticado, já líquido do desconto e já com o acréscimo do item. */
  unitPrice: number;
  /**
   * Desconto unitário do item, em reais; o preço de tabela era
   * `unitPrice + discount − surcharge`.
   */
  discount?: number | null;
  /**
   * Acréscimo unitário do item — o serviço cobrado junto do produto. Já está
   * dentro de `unitPrice`.
   */
  surcharge?: number | null;
  /** Justificativa do acréscimo, como o operador a escreveu no balcão. */
  surchargeReason?: string | null;
  subtotal: number;
  unitCost?: number | null;
  totalCost?: number | null;
  /** Quantas unidades já voltaram (22/12/2026). */
  returnedQuantity?: number;
};

/** Os itens da venda no detalhe, com desconto, acréscimo e o que já foi devolvido. */
export function SaleItemsTable({ items, loading }: { items: SaleDetailsItem[]; loading: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/50">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/30 text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 sm:px-4">Item</th>
            <th className="hidden px-4 py-2 text-center sm:table-cell">Qtd</th>
            <th className="hidden px-4 py-2 text-right sm:table-cell">Unitário</th>
            <th className="hidden px-4 py-2 text-right sm:table-cell">Custo un.</th>
            <th className="px-3 py-2 text-right sm:px-4">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={5} className="py-8 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-xs text-muted-foreground">
                Nenhum item encontrado nesta venda.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id} className="border-b border-border/50 last:border-0">
                <td className="px-3 py-3 font-medium sm:px-4">
                  {item.productName || item.product?.name || `Produto #${item.productId}`}
                  {(item.returnedQuantity ?? 0) > 0 && (
                    <Badge
                      variant="outline"
                      className="ml-2 border-amber-500/50 font-normal text-amber-700 dark:text-amber-400"
                    >
                      {item.returnedQuantity === item.quantity
                        ? "Devolvido"
                        : `${item.returnedQuantity} de ${item.quantity} devolvidos`}
                    </Badge>
                  )}
                  {/* Celular: quantidade, preço e custo embaixo do nome. As
                              cinco colunas, dentro da caixa `overflow-hidden`,
                              CORTAVAM o Subtotal sem deixar rolar até ele. */}
                  <p className="mt-0.5 text-xs font-normal text-muted-foreground sm:hidden">
                    {item.quantity} × {formatCurrency(item.unitPrice)}
                    {(item.discount ?? 0) > 0 && (
                      <span className="ml-1 line-through">
                        {formatCurrency(round2(item.unitPrice + (item.discount ?? 0)))}
                      </span>
                    )}
                    {item.unitCost != null && <> · custo {formatCurrency(item.unitCost)}</>}
                  </p>
                  {/* Âmbar, o "atenção" da casa: a linha tem cobrança
                              além do produto. Nunca cor sozinha — o rótulo e o
                              motivo escrito pelo operador vêm junto, que é o que
                              responde "por que essa venda deu R$ 5,00 a mais". */}
                  {(item.surcharge ?? 0) > 0 && (
                    <p className="text-[11px] text-amber-500">
                      + {formatCurrency(round2((item.surcharge ?? 0) * item.quantity))} ·{" "}
                      {item.surchargeReason || "Acréscimo sem justificativa"}
                    </p>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-center sm:table-cell">{item.quantity}</td>
                <td className="hidden px-4 py-3 text-right sm:table-cell">
                  {formatCurrency(item.unitPrice)}
                  {/* Preço de tabela riscado quando houve desconto no item: é o
                              mesmo sinal que o carrinho do PDV dá, e sem ele o desconto
                              do rodapé não teria de onde ter vindo. */}
                  {(item.discount ?? 0) > 0 && (
                    <p className="text-[11px] text-muted-foreground line-through">
                      {formatCurrency(round2(item.unitPrice + (item.discount ?? 0)))}
                    </p>
                  )}
                </td>
                <td className="hidden px-4 py-3 text-right text-muted-foreground sm:table-cell">
                  {item.unitCost != null ? formatCurrency(item.unitCost) : "—"}
                </td>
                <td className="px-3 py-3 text-right font-medium sm:px-4">{formatCurrency(item.subtotal)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
