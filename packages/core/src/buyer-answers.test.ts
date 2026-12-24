import { describe, expect, it } from "vitest";
import { buyerAnswersChanges, buyerAnswersProblem, type BuyerAnswers } from "./buyer-answers";

const recorded: BuyerAnswers = { firstPurchase: true, gender: 2, ageRange: 2 };

describe("buyerAnswersChanges", () => {
  it("manda só a resposta que mudou", () => {
    expect(buyerAnswersChanges(recorded, { ...recorded, firstPurchase: false }, false)).toEqual({
      firstPurchase: false,
    });
  });

  it("o perfil vai sempre em par, mesmo mudando só a idade", () => {
    expect(buyerAnswersChanges(recorded, { ...recorded, ageRange: 4 }, false)).toEqual({
      observedGender: 2,
      observedAgeRange: 4,
    });
  });

  it("nada mudou: nada a mandar", () => {
    expect(buyerAnswersChanges(recorded, { ...recorded }, false)).toBeNull();
  });

  it("a venda sem resposta nenhuma pode ganhar uma, e continuar sem também", () => {
    const empty: BuyerAnswers = { firstPurchase: null, gender: 0, ageRange: 0 };
    expect(buyerAnswersChanges(empty, { ...empty, firstPurchase: false }, false)).toEqual({
      firstPurchase: false,
    });
    expect(buyerAnswersChanges(empty, empty, false)).toBeNull();
  });

  it("com cliente o perfil nunca vai, nem o que foi marcado antes de escolher o cliente", () => {
    const draft: BuyerAnswers = { firstPurchase: false, gender: 1, ageRange: 0 };
    expect(buyerAnswersChanges(recorded, draft, true)).toEqual({ firstPurchase: false });
  });
});

describe("buyerAnswersProblem", () => {
  it("perfil pela metade não salva; inteiro ou em branco, sim", () => {
    expect(buyerAnswersProblem({ observedGender: 1, observedAgeRange: 0 })).toMatch(/sexo e a idade/);
    expect(buyerAnswersProblem({ observedGender: 0, observedAgeRange: 3 })).toMatch(/sexo e a idade/);
    expect(buyerAnswersProblem({ observedGender: 1, observedAgeRange: 3 })).toBeNull();
    expect(buyerAnswersProblem({ observedGender: 0, observedAgeRange: 0 })).toBeNull();
  });

  it("corrigir só a primeira compra não fala do perfil", () => {
    expect(buyerAnswersProblem({ firstPurchase: false })).toBeNull();
    expect(buyerAnswersProblem(null)).toBeNull();
  });
});
