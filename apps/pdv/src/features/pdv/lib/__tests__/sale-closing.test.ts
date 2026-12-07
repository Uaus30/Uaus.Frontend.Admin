// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { LoyaltySaleOutcomeDto } from "@workspace/api-client-react";
import type { ReceiptData } from "@workspace/receipt";
import { greetingName, paperCardQuestion, withLoyaltyBalance } from "../sale-closing";

const card = {
  id: 1,
  stamps: 4,
  stampsRequired: 10,
  middleStamp: 5,
  openedAt: "2026-10-01T10:00:00",
  expiresAt: "2027-10-01T23:59:59",
  status: "Open",
  nextRewardAt: 5,
  nextRewardType: "Amount",
  nextRewardValue: 5,
};

const outcome = (overrides: Partial<LoyaltySaleOutcomeDto> = {}): LoyaltySaleOutcomeDto => ({
  stamped: true,
  stampNumber: 4,
  cardCompleted: false,
  card,
  unlockedRewards: [],
  minimumPurchaseForStamp: 10,
  ...overrides,
});

describe("greetingName", () => {
  it("o primeiro nome, com só a inicial maiúscula quando veio tudo igual", () => {
    expect(greetingName("MARIA APARECIDA DA SILVA")).toBe("Maria");
    expect(greetingName("joão")).toBe("João");
    expect(greetingName("  Ana  Paula ")).toBe("Ana");
  });

  it("nome com maiúsculas misturadas fica como foi escrito", () => {
    expect(greetingName("DiCaprio Silva")).toBe("DiCaprio");
  });

  it("nome vazio não vira agradecimento", () => {
    expect(greetingName("   ")).toBe("");
  });
});

describe("paperCardQuestion", () => {
  it("compra que carimbou: pergunta pelo carimbo do papel", () => {
    expect(paperCardQuestion(outcome())).toBe("Já carimbou o cartão de papel? É o 4º carimbo.");
  });

  it("cartão completo: recolher e entregar um novo com o extra", () => {
    expect(paperCardQuestion(outcome({ cardCompleted: true, card: { ...card, stamps: 1 } }))).toBe(
      "Recolheu o cartão completo e entregou um novo com 1 carimbo?",
    );
    expect(paperCardQuestion(outcome({ cardCompleted: true, card: { ...card, stamps: 0 } }))).toBe(
      "Recolheu o cartão completo e entregou um novo?",
    );
  });

  it("sem carimbo, sem pergunta", () => {
    expect(paperCardQuestion(outcome({ stamped: false }))).toBeNull();
    expect(paperCardQuestion(null)).toBeNull();
  });
});

describe("withLoyaltyBalance", () => {
  const receipt = { saleId: 42, total: 12 } as unknown as ReceiptData;

  it("põe o saldo do cartão no comprovante", () => {
    expect(withLoyaltyBalance(receipt, outcome())).toMatchObject({
      saleId: 42,
      loyalty: {
        stamps: 4,
        stampsRequired: 10,
        toNextReward: 1,
        nextRewardLabel: expect.stringMatching(/^R\$\s5,00$/),
      },
    });
  });

  it("sem cartão, o comprovante sai como veio", () => {
    expect(withLoyaltyBalance(receipt, outcome({ card: null }))).toBe(receipt);
    expect(withLoyaltyBalance(receipt, null)).toBe(receipt);
  });
});
