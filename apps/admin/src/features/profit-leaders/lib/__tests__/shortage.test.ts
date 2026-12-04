import { describe, expect, it } from "vitest";
import { alertBadgeLabel, alertLabel, readAlert } from "../profit-leaders";
import { describeShortage, isShortage, quandoAcaba, readShortage } from "../shortage";
import { RELATORIO_DE_TESTE, liderDeTeste } from "../../__tests__/fixtures";

/**
 * O alerta vermelho de campeão esgotado ou acabando (04/12/2026).
 *
 * Quem decide o alerta é o backend; aqui se protege a TRADUÇÃO: que o texto
 * diga o prazo em dias que se leem, que esgotado não fale de "queda" para quem
 * não caiu, e que a manchete conte certo no singular e no plural.
 */

const resumo = (stockOutLeaders: number, runningOutLeaders: number, shortageProfit: number) => ({
  ...RELATORIO_DE_TESTE.summary,
  stockOutLeaders,
  runningOutLeaders,
  shortageProfit,
});

describe("isShortage", () => {
  it("só esgotado e acabando — estoque curto continua âmbar", () => {
    expect(isShortage(liderDeTeste({ alert: "StockOut" }))).toBe(true);
    expect(isShortage(liderDeTeste({ alert: "RunningOut" }))).toBe(true);
    expect(isShortage(liderDeTeste({ alert: "LowCoverage" }))).toBe(false);
    expect(isShortage(liderDeTeste({ alert: "ParkedStock" }))).toBe(false);
    expect(isShortage(liderDeTeste({ alert: "None" }))).toBe(false);
  });
});

describe("quandoAcaba", () => {
  it("lê a cobertura como prazo", () => {
    expect(quandoAcaba(0.4)).toBe("acaba hoje");
    expect(quandoAcaba(1.2)).toBe("acaba em 1 dia");
    expect(quandoAcaba(4.6)).toBe("acaba em 5 dias");
    // Sem ritmo calculado o backend não teria dito "acabando"; se disser, a
    // frase cai na régua em vez de inventar um número.
    expect(quandoAcaba(null)).toBe("acaba em menos de 7 dias");
  });
});

describe("readShortage", () => {
  it("acabando diz quantas peças restam e em quantos dias acabam", () => {
    const texto = readShortage(liderDeTeste({ alert: "RunningOut", stock: 3, coverageDays: 4.2 }));

    expect(texto).toBe("Restam 3 peças — acaba em 4 dias no ritmo do período. Reponha já.");
    expect(readShortage(liderDeTeste({ alert: "RunningOut", stock: 1, coverageDays: 0.5 }))).toContain(
      "Restam 1 peça — acaba hoje",
    );
  });

  it("esgotado de quem NÃO caiu fala do lucro que deixa de entrar, não de procura", () => {
    // Até 03/12/2026 a frase era sempre "caiu sem saldo em casa" — falsa para o
    // campeão estável que simplesmente zerou a prateleira.
    const texto = readShortage(
      liderDeTeste({
        archetype: "Workhorse",
        alert: "StockOut",
        stock: 0,
        recentProfit: 64.8,
        recentDays: 23,
      }),
    );

    expect(texto).toMatch(/^Esgotado: cada dia sem ele é lucro que não entra\./);
    expect(texto).toMatch(/2,82\/dia de lucro/);
    expect(texto).not.toMatch(/procura/);
  });

  it("esgotado de quem caiu lembra que a queda pode ser a falta", () => {
    const texto = readShortage(liderDeTeste({ archetype: "Declining", alert: "StockOut", stock: 0 }));

    expect(texto).toMatch(/^Caiu sem saldo em casa/);
  });

  it("sem venda recente não inventa ritmo", () => {
    const texto = readShortage(
      liderDeTeste({ alert: "StockOut", stock: 0, recentProfit: 0, recentDays: 23 }),
    );

    expect(texto).not.toMatch(/\/dia/);
  });

  it("readAlert entrega a mesma frase, e a pílula diz o nome por extenso", () => {
    const lider = liderDeTeste({ alert: "RunningOut", stock: 2, coverageDays: 3 });

    expect(readAlert(lider)).toBe(readShortage(lider));
    expect(alertLabel("StockOut")).toBe("Esgotado");
    expect(alertBadgeLabel(lider)).toBe("Acabando");
  });
});

describe("describeShortage", () => {
  it("cala quando nenhum campeão está em falta", () => {
    expect(describeShortage(resumo(0, 0, 0))).toBeNull();
  });

  it("conta esgotados e acabando numa frase só, com o lucro em jogo", () => {
    const falta = describeShortage(resumo(3, 4, 1234.5));

    expect(falta?.titulo).toBe("3 campeões esgotados e 4 acabando");
    expect(falta?.detalhe).toMatch(/^Juntos fizeram R\$\s*1\.234,50 do lucro do período/);
  });

  it("resolve o singular e cada lado sozinho", () => {
    expect(describeShortage(resumo(1, 0, 10))?.titulo).toBe("1 campeão esgotado");
    expect(describeShortage(resumo(1, 0, 10))?.detalhe).toMatch(/^Ele fez/);
    expect(describeShortage(resumo(0, 1, 10))?.titulo).toBe("1 campeão acabando");
    expect(describeShortage(resumo(0, 2, 10))?.titulo).toBe("2 campeões acabando");
  });
});
