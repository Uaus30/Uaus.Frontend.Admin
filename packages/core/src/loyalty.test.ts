import { describe, expect, it } from "vitest";
import {
  cardSlots,
  describeLoyaltyReward,
  describeLoyaltyStamp,
  describeStatementEntry,
  formatLoyaltyPrize,
  fullCardSlots,
  ordinal,
  stampProgress,
  stampsToNextReward,
} from "./loyalty";

describe("stampProgress", () => {
  it("diz quanto falta para o carimbo", () => {
    expect(stampProgress(6.5, 10)).toEqual({ earnsStamp: false, missing: 3.5 });
  });

  it("no mínimo exato já ganha o carimbo", () => {
    expect(stampProgress(10, 10)).toEqual({ earnsStamp: true, missing: 0 });
  });

  it("não sofre com o ponto flutuante dos centavos", () => {
    expect(stampProgress(9.9, 10).missing).toBe(0.1);
  });

  it("carrinho vazio não ganha carimbo, mesmo com mínimo zero", () => {
    expect(stampProgress(0, 0).earnsStamp).toBe(false);
  });
});

describe("cardSlots", () => {
  const filledNumbers = (slots: ReturnType<typeof cardSlots>) =>
    slots.filter((s) => s.filled).map((s) => s.number);

  it("com 8 carimbos num cartão de 10, mostra o trecho 6 a 10 com três cheias", () => {
    const slots = cardSlots(8, 10, 5);

    expect(slots.map((s) => s.number)).toEqual([6, 7, 8, 9, 10]);
    expect(filledNumbers(slots)).toEqual([6, 7, 8]);
    expect(slots.at(-1)?.prize).toBe(true);
  });

  it("no 5º carimbo, mostra o primeiro trecho cheio: é a hora do prêmio", () => {
    expect(filledNumbers(cardSlots(5, 10, 5))).toEqual([1, 2, 3, 4, 5]);
  });

  it("cartão novo com o carimbo extra mostra a primeira casa cheia", () => {
    expect(filledNumbers(cardSlots(1, 10, 5))).toEqual([1]);
  });

  it("sem prêmio do meio, mostra o cartão inteiro", () => {
    expect(cardSlots(3, 6, null).map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("abaixo do meio com o prêmio do meio já liberado, o próximo é o último", () => {
    // 4 de 10 depois de um ajuste que tirou carimbo: o prêmio do 5º já saiu.
    const slots = cardSlots(4, 10, 5, 10);

    expect(slots.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(slots.filter((s) => s.prize).map((s) => s.number)).toEqual([10]);
  });

  it("com o prêmio do meio por vir, segue o trecho até ele", () => {
    expect(cardSlots(4, 10, 5, 5).map((s) => s.number)).toEqual([1, 2, 3, 4, 5]);
    expect(cardSlots(8, 10, 5, 10).map((s) => s.number)).toEqual([6, 7, 8, 9, 10]);
  });
});

describe("stampsToNextReward e ordinal", () => {
  it("conta o que falta e escreve como no papel", () => {
    expect(stampsToNextReward(8, 10)).toBe(2);
    expect(stampsToNextReward(5, 5)).toBe(0);
    expect(ordinal(8)).toBe("8º");
  });
});

describe("formatLoyaltyPrize", () => {
  it("escreve valor em reais e porcentagem com vírgula", () => {
    expect(formatLoyaltyPrize(false, 5)).toMatch(/R\$\s5,00/);
    expect(formatLoyaltyPrize(true, 7.5)).toBe("7,5%");
  });
});

describe("describeLoyaltyReward", () => {
  const reward = {
    final: false,
    percentage: false,
    discountValue: 5,
    redeemedAt: null,
    expired: false,
    redeemUntil: "2027-12-03T23:59:59",
  };

  it("conta se foi trocado, se venceu ou até quando vale", () => {
    expect(describeLoyaltyReward({ ...reward, redeemedAt: "2026-12-21T10:00:00" }, 5, 10)).toMatch(
      /^Prêmio do 5º carimbo \(R\$\s5,00\): trocado em 21\/12\/2026$/,
    );
    expect(describeLoyaltyReward({ ...reward, expired: true }, 5, 10)).toContain("venceu em 03/12/2027");
    expect(describeLoyaltyReward({ ...reward, final: true }, 5, 10)).toMatch(
      /^Prêmio do 10º carimbo.*disponível até 03\/12\/2027$/,
    );
  });

  it("trocado vence o vencido: o prêmio usado não aparece como perdido", () => {
    expect(
      describeLoyaltyReward({ ...reward, redeemedAt: "2026-12-21T10:00:00", expired: true }, 5, 10),
    ).toContain("trocado em");
  });

  it("sem a posição do prêmio, não inventa o número do carimbo", () => {
    expect(describeLoyaltyReward(reward, null, 10)).toMatch(/^Prêmio \(R\$/);
  });
});

describe("describeLoyaltyStamp", () => {
  it("a linha de um carimbo mostra o número do papel", () => {
    expect(describeLoyaltyStamp({ position: 4 })).toBe("4º");
    expect(describeLoyaltyStamp({ position: 1, points: 1, bonus: true })).toBe("1º (extra)");
  });

  it("a linha de vários carimbos mostra todos, para nenhum sumir do papel", () => {
    expect(describeLoyaltyStamp({ position: 8, points: 3, adjustment: true })).toBe("6º a 8º (ajuste)");
    expect(describeLoyaltyStamp({ position: 2, points: 2, bonus: true })).toBe("1º e 2º (extra)");
  });

  it("o ajuste que tira não parece carimbo dado", () => {
    expect(describeLoyaltyStamp({ position: 4, points: -1, adjustment: true })).toBe(
      "Tirou 1 (ajuste, fica com 4)",
    );
    expect(describeLoyaltyStamp({ position: 0, points: -3, adjustment: true })).toBe(
      "Tirou 3 (ajuste, fica com 0)",
    );
  });
});

describe("fullCardSlots", () => {
  it("o extrato mostra o cartão inteiro, com as duas casas de prêmio", () => {
    const slots = fullCardSlots(5, 10, 5);

    expect(slots).toHaveLength(10);
    expect(slots.filter((slot) => slot.filled).map((slot) => slot.number)).toEqual([1, 2, 3, 4, 5]);
    expect(slots.filter((slot) => slot.prize).map((slot) => slot.number)).toEqual([5, 10]);
  });

  it("sem prêmio do meio (ou fora do cartão), só a última casa é prêmio", () => {
    expect(
      fullCardSlots(3, 10, null)
        .filter((slot) => slot.prize)
        .map((slot) => slot.number),
    ).toEqual([10]);
    expect(
      fullCardSlots(3, 10, 10)
        .filter((slot) => slot.prize)
        .map((slot) => slot.number),
    ).toEqual([10]);
    expect(
      fullCardSlots(3, 10, 0)
        .filter((slot) => slot.prize)
        .map((slot) => slot.number),
    ).toEqual([10]);
  });

  it("saldo acima do cartão ou negativo não desenha casa a mais nem a menos", () => {
    expect(fullCardSlots(14, 10, 5).every((slot) => slot.filled)).toBe(true);
    expect(fullCardSlots(-2, 10, 5).some((slot) => slot.filled)).toBe(false);
    expect(fullCardSlots(0, 0)).toEqual([]);
  });
});

describe("describeStatementEntry", () => {
  it("carimbo de venda: +1, o número do papel e a venda (o nome do PDV: «Compra #» no admin é a de fornecedor)", () => {
    expect(describeStatementEntry({ position: 4, saleId: 2585 })).toEqual({
      badge: "+1",
      tone: "stamp",
      title: "4º",
      detail: "Venda #2585",
    });
  });

  it("ajuste que dá: +6, com o motivo e quem ajustou", () => {
    expect(
      describeStatementEntry({
        position: 6,
        points: 6,
        adjustment: true,
        reason: " Cartão de papel com 6 carimbos ",
        userName: "Wagner Barbosa",
      }),
    ).toEqual({
      badge: "+6",
      tone: "adjust",
      title: "1º a 6º (ajuste)",
      detail: "Cartão de papel com 6 carimbos · por Wagner Barbosa",
    });
  });

  it("ajuste que tira: o sinal de menos, para não parecer carimbo dado", () => {
    const entry = describeStatementEntry({
      position: 5,
      points: -1,
      adjustment: true,
      reason: "Lançado em dobro",
    });

    expect(entry.badge).toBe("−1");
    expect(entry.tone).toBe("remove");
    expect(entry.title).toBe("Tirou 1 (ajuste, fica com 5)");
  });

  it("o extra do cartão novo e a linha sem nada a dizer embaixo", () => {
    expect(describeStatementEntry({ position: 2, points: 2, bonus: true })).toEqual({
      badge: "+2",
      tone: "bonus",
      title: "1º e 2º (extra)",
      detail: null,
    });
    expect(describeStatementEntry({ position: 3, reason: "   " }).detail).toBeNull();
  });
});
