import { describe, expect, it } from "vitest";
import type { ProductPerformanceParametersDto } from "@workspace/api-client-react";
import {
  CLASS_INFO,
  coberturaLegivel,
  componentesDaNota,
  duracaoLegivel,
  formatWeight,
  semVenderLegivel,
  tomDaCobertura,
  tomDaNota,
} from "../performance";

describe("vocabulário do desempenho de produtos", () => {
  it("o tom da nota usa os MESMOS cortes que o backend usou para classificar", () => {
    // Dois cortes diferentes fariam a pílula verde aparecer ao lado do rótulo
    // "Regular", que é o pior tipo de erro numa tela de leitura rápida.
    expect(tomDaNota(85, 70, 40)).toBe("bom");
    expect(tomDaNota(70, 70, 40)).toBe("bom");
    expect(tomDaNota(55, 70, 40)).toBe("neutro");
    expect(tomDaNota(20, 70, 40)).toBe("atencao");
    expect(tomDaNota(0, 70, 40)).toBe("ruim");
  });

  it("a cobertura vira texto que se compara com 'a próxima compra'", () => {
    expect(coberturaLegivel(null, 0)).toBe("esgotado");
    expect(coberturaLegivel(null, 12)).toBe("sem giro");
    expect(coberturaLegivel(0.4, 5)).toBe("acaba hoje");
    expect(coberturaLegivel(18, 5)).toBe("18 dias");
    expect(coberturaLegivel(120, 30)).toBe("4 meses");
    // 1.035 dias é preciso e ilegível; "2.8 anos" se compara de cabeça.
    expect(coberturaLegivel(1035, 92)).toBe("2.8 anos");
  });

  it("cobertura curta é atenção e mais de um ano é dinheiro dormindo", () => {
    expect(tomDaCobertura(7, 5, 21, 365)).toBe("atencao");
    expect(tomDaCobertura(120, 30, 21, 365)).toBe("neutro");
    expect(tomDaCobertura(1035, 92, 21, 365)).toBe("ruim");
    expect(tomDaCobertura(null, 12, 21, 365)).toBe("ruim");
  });

  it("a faixa do meio fica sem cor, e o produto novo fica em cinza", () => {
    // Colorir os três estados gastaria o contraste que faz os extremos
    // saltarem, que é a única coisa que se enxerga num ranking de cem linhas.
    expect(CLASS_INFO.Standout.tom).toBe("bom");
    expect(CLASS_INFO.Steady.tom).toBe("neutro");
    expect(CLASS_INFO.Weak.tom).toBe("atencao");
    expect(CLASS_INFO.Stalled.tom).toBe("ruim");
    expect(CLASS_INFO.New.tom).toBe("mudo");
  });

  it("o peso sai com uma casa, para os três somarem 100%", () => {
    // Arredondados para inteiro, 35,7 + 35,7 + 28,6 virariam 36 + 36 + 29 = 101%.
    expect(formatWeight(0.3571)).toBe("35,7%");
    expect(formatWeight(0.2857)).toBe("28,6%");
    expect(formatWeight(0.2)).toBe("20%");
  });

  it("a conta da nota lista só o que tem peso", () => {
    const pesos = {
      turnoverWeight: 0,
      marginWeight: 0.3571,
      resultWeight: 0.3571,
      consistencyWeight: 0.2857,
      capitalWeight: 0,
      liquidityWeight: 0,
    } as ProductPerformanceParametersDto;

    const conta = componentesDaNota(
      { turnover: 40, margin: 90, result: 80, consistency: 70, capital: 5, liquidity: 3 },
      pesos,
    );

    // Desde 04/12/2026 o estoque não entra na nota. Listar giro, capital e
    // liquidez com peso zero faria o produto parecer punido por eles.
    expect(conta.map((x) => x.nome)).toEqual(["Margem", "Resultado", "Constância"]);
    expect(conta[0]).toEqual({ nome: "Margem", valor: 90, peso: 0.3571 });
  });

  it("o tempo sem vender diz 'nunca' quando não há venda nenhuma", () => {
    expect(semVenderLegivel(null)).toBe("nunca vendeu");
    expect(semVenderLegivel(undefined)).toBe("nunca vendeu");
    expect(semVenderLegivel(0)).toBe("há 0 dias");
    expect(semVenderLegivel(45)).toBe("há 45 dias");
    expect(semVenderLegivel(200)).toBe("há 7 meses");
  });

  it("a duração troca de unidade onde a leitura troca", () => {
    expect(duracaoLegivel(60)).toBe("60 dias");
    expect(duracaoLegivel(61)).toBe("2 meses");
    expect(duracaoLegivel(720)).toBe("24 meses");
    expect(duracaoLegivel(721)).toBe("2.0 anos");
  });
});
