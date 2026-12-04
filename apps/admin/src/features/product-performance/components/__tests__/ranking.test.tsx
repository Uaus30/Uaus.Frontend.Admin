import type { ComponentProps } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Flame, Sparkles } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import type { ProductPerformanceItemDto } from "@workspace/api-client-react";
import { PerformanceSuggestions } from "../PerformanceSuggestions";
import { ProductRankingTable } from "../ProductRankingTable";
import type { RankingVariant } from "../RankingHeader";
import { PARAMETROS, produto } from "./fixtures";

/**
 * As peças visuais dos melhores e dos piores que venderam.
 *
 * O que está protegido aqui é o que a tela AFIRMA de relance: a coluna que só
 * existe do lado dos piores, a conta da nota (que não pode listar o que deixou
 * de pesar), o botão da lista completa e o texto de cada ação. Nada disso quebra
 * compilação quando erra — a tela só passa a recomendar outra coisa.
 */

function tabela(
  variant: RankingVariant,
  products: ProductPerformanceItemDto[],
  extra: Partial<ComponentProps<typeof ProductRankingTable>> = {},
) {
  return (
    <ProductRankingTable
      title={variant === "best" ? "Os 100 melhores" : "Os 100 piores que venderam"}
      description="pela nota"
      icon={variant === "best" ? Sparkles : Flame}
      variant={variant}
      products={products}
      total={products.length}
      fullSize={products.length}
      parameters={PARAMETROS}
      focusLabel={null}
      emptyMessage="vazio"
      onExport={() => undefined}
      exporting={false}
      {...extra}
    />
  );
}

const FRACO = produto({
  productId: 3,
  productName: "JARRA DE PLASTICO",
  class: "Weak",
  action: "Burn",
  score: 10.66,
  salesScore: 10.66,
  units: 1,
  margin: -428.57,
  profit: -60,
  sellThrough: 6.25,
  coverageDays: 1350,
  capitalAtRisk: 525.84,
  stockCost: 555,
});

describe("ProductRankingTable — melhores e piores", () => {
  it("a coluna de capital em risco só existe do lado dos piores", () => {
    const { rerender } = render(tabela("best", [produto({})]));
    expect(screen.queryByText("Em risco")).toBeNull();

    rerender(tabela("worst", [FRACO]));
    expect(screen.getByText("Em risco")).toBeTruthy();
  });

  it("a linha diz em palavras o que o produto é e o que fazer com ele", () => {
    render(tabela("worst", [FRACO]));

    // Cor nunca sozinha: o rótulo em texto é o que sobrevive à impressão em
    // preto e branco e a quem não distingue verde de âmbar.
    expect(screen.getByText("Fraco")).toBeTruthy();
    expect(screen.getByText("Queimar estoque")).toBeTruthy();
    expect(screen.getByText("3.7 anos")).toBeTruthy();
  });

  it("a conta da nota lista só o que pesa — o estoque saiu dela em 04/12/2026", () => {
    render(
      tabela("best", [
        produto({
          score: 81.4,
          scoreBreakdown: { turnover: 12, margin: 90, result: 80, consistency: 72, capital: 5, liquidity: 3 },
        }),
      ]),
    );

    const conta = screen.getByText("81,4").getAttribute("title") ?? "";

    // Listar giro, capital e liquidez com peso zero faria o produto parecer
    // punido por um estoque que não conta mais.
    expect(conta).toBe("Nota 81,4 — Margem 90,0 (35,7%) · Resultado 80,0 (35,7%) · Constância 72,0 (28,6%)");
    expect(conta).not.toMatch(/Giro|Capital|Liquidez/);
  });

  it("abre na ordem que o servidor mandou e reordena ao clicar no cabeçalho", () => {
    // Os três chegam como o servidor numerou: pior nota primeiro. O FRACO BARATO
    // é o que menos prende dinheiro e o que tem a nota menos ruim — é ele que
    // troca de ponta quando a leitura passa a ser pelo dinheiro.
    const piores = [
      produto({ productId: 1, productName: "FRACO CARO", score: 4.1, capitalAtRisk: 800, rank: 1 }),
      produto({ productId: 2, productName: "MEIO", score: 16.9, capitalAtRisk: 120, rank: 2 }),
      produto({ productId: 3, productName: "FRACO BARATO", score: 21.4, capitalAtRisk: 5, rank: 3 }),
    ];

    render(tabela("worst", piores));

    const nomes = () =>
      screen
        .getAllByRole("row")
        .slice(1)
        .map((linha) => within(linha).getAllByRole("cell")[1].textContent);

    expect(nomes()?.[0]).toContain("FRACO CARO");
    expect(nomes()?.[2]).toContain("FRACO BARATO");

    // Um clique em "Nota" inverte: o menos pior sobe.
    fireEvent.click(screen.getByRole("button", { name: /Nota/ }));
    expect(nomes()?.[0]).toContain("FRACO BARATO");

    // E "Em risco" responde a outra pergunta, sobre as mesmas três linhas.
    fireEvent.click(screen.getByRole("button", { name: /Em risco/ }));
    expect(nomes()?.[0]).toContain("FRACO CARO");
    expect(nomes()?.[2]).toContain("FRACO BARATO");
  });

  it("a nota aparece com uma casa decimal, que é o que separa uma linha da outra", () => {
    render(
      tabela("worst", [
        produto({ productId: 1, productName: "FRACO A", score: 4.08, class: "Weak", units: 1 }),
        produto({ productId: 2, productName: "FRACO B", score: 3.61, class: "Weak", units: 1 }),
      ]),
    );

    // Arredondadas para inteiro as duas virariam "4" e a lista pareceria fora de
    // ordem — que foi o relato que originou a mudança.
    expect(screen.getByText("4,1")).toBeTruthy();
    expect(screen.getByText("3,6")).toBeTruthy();
  });

  it("o recorte vazio explica em vez de mostrar tabela em branco", () => {
    render(
      tabela("best", [], {
        total: 100,
        focusLabel: "Queimar estoque",
        emptyMessage: "Nenhum produto deste recorte entrou no ranking dos melhores.",
      }),
    );

    expect(screen.getByText("Nenhum produto deste recorte entrou no ranking dos melhores.")).toBeTruthy();
    expect(screen.getByText("Queimar estoque")).toBeTruthy();
  });
});

describe("ProductRankingTable — baixar a lista completa", () => {
  it("o botão diz o tamanho da lista INTEIRA, e não o das cem da tela", () => {
    const onExport = vi.fn();
    render(tabela("worst", [FRACO], { total: 100, fullSize: 423, onExport }));

    // O pedido do dono foi a lista completa — eram 401 parados no dia. O botão
    // dizendo "100" faria parecer que a planilha traz só o que está na tela.
    const botao = screen.getByRole("button", { name: /Baixar lista completa \(423\)/ });
    fireEvent.click(botao);

    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it("enquanto gera, o botão avisa e não aceita um segundo clique", () => {
    const onExport = vi.fn();
    render(tabela("best", [produto({})], { fullSize: 204, onExport, exporting: true }));

    const botao = screen.getByRole("button", { name: /Gerando planilha/ });
    expect((botao as HTMLButtonElement).disabled).toBe(true);
  });

  it("lista vazia no servidor não oferece planilha vazia", () => {
    render(tabela("best", [], { fullSize: 0 }));

    const botao = screen.getByRole("button", { name: /Baixar lista completa \(0\)/ });
    expect((botao as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("PerformanceSuggestions", () => {
  it("cada card mede uma coisa diferente, porque cada ação É uma coisa diferente", () => {
    const onSelect = vi.fn();

    render(
      <PerformanceSuggestions
        selected={null}
        onSelect={onSelect}
        suggestions={[
          { action: "RaisePrice", products: 23, amount: 330.47, revenue: 900, profit: 100, stockCost: 300 },
          { action: "Burn", products: 223, amount: 12732.83, revenue: 100, profit: 10, stockCost: 12732.83 },
          { action: "Restock", products: 0, amount: 0, revenue: 0, profit: 0, stockCost: 0 },
        ]}
      />,
    );

    const subir = screen.getByText("Subir preço").closest("div")?.parentElement as HTMLElement;
    expect(within(subir).getByText(/de lucro deixado na mesa/)).toBeTruthy();

    const queimar = screen.getByText("Queimar estoque").closest("div")?.parentElement as HTMLElement;
    expect(within(queimar).getByText(/de custo parado na prateleira/)).toBeTruthy();

    // Card sem produto não convida ao clique nem finge ter conteúdo.
    expect(screen.getByText("Nenhum produto pede esta decisão agora.")).toBeTruthy();
  });
});
