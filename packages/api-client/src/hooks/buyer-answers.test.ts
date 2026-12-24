import { describe, expect, it } from "vitest";
import { describeSaleBuyerAnswers, saleBuyerAnswers } from "./buyer-answers";

describe("as respostas gravadas na venda", () => {
  it("lê o enum pelo nome, como a API manda, e o campo ausente como sem resposta", () => {
    expect(
      saleBuyerAnswers({ firstPurchase: false, observedGender: "Female", observedAgeRange: "From35To59" }),
    ).toEqual({ firstPurchase: false, gender: 1, ageRange: 3 });
    // `WhenWritingNull`: a resposta nula nem vem no JSON.
    expect(saleBuyerAnswers({})).toEqual({ firstPurchase: null, gender: 0, ageRange: 0 });
  });

  it("descreve em uma linha, e nada quando ninguém respondeu", () => {
    const profile = { observedGender: "Male", observedAgeRange: "From60" };
    expect(describeSaleBuyerAnswers({ firstPurchase: true, ...profile })).toBe(
      "Primeira compra · Masculino · 60+",
    );
    expect(describeSaleBuyerAnswers({ firstPurchase: false })).toBe("Já comprou aqui");
    expect(describeSaleBuyerAnswers({ observedGender: "NotInformed" })).toBeNull();
  });

  it("com cliente, o perfil que sobrou na venda não aparece", () => {
    expect(
      describeSaleBuyerAnswers({
        customerId: 7,
        firstPurchase: true,
        observedGender: 1,
        observedAgeRange: 2,
      }),
    ).toBe("Primeira compra");
  });
});
