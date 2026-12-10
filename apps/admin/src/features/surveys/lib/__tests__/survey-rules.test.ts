import { describe, expect, it } from "vitest";
import { CUSTOMER_GENDER, OBSERVED_AGE_RANGE, type SurveyResponseDto } from "@workspace/api-client-react";
import {
  answerOf,
  buildPayload,
  describeResponse,
  draftGaps,
  emptyDraft,
  formatAnsweredAt,
  gapCount,
  selectedHints,
  selectedTextOption,
  toggleOption,
  visibleQuestions,
} from "../survey-rules";
import type { SurveyDraft } from "../../types";
import { natalSurvey } from "./survey-fixture";

const question = (key: string) => natalSurvey.questions.find((q) => q.key === key)!;

/** Marca as opções em sequência, como os toques na tela. */
function tap(draft: SurveyDraft, questionKey: string, ...optionKeys: string[]): SurveyDraft {
  let answer = answerOf(draft, questionKey);
  for (const key of optionKeys) answer = toggleOption(question(questionKey), answer, key);
  return { ...draft, answers: { ...draft.answers, [questionKey]: answer } };
}

const keys = (draft: SurveyDraft) => visibleQuestions(natalSurvey, draft).map((q) => q.key);

describe("visibleQuestions", () => {
  it("em branco mostra só as perguntas sem condição", () => {
    expect(keys(emptyDraft())).toEqual(["bought_before", "wanted_products", "comment"]);
  });

  it("quem já comprou pula o 'conhece a loja?' e ganha a de variedade", () => {
    expect(keys(tap(emptyDraft(), "bought_before", "once_or_twice"))).toEqual([
      "bought_before",
      "wanted_products",
      "finds_what_wants",
      "comment",
    ]);
  });

  it("quem nunca comprou e conhece responde o motivo; a condição encadeia", () => {
    const never = tap(emptyDraft(), "bought_before", "never");
    expect(keys(never)).toEqual(["bought_before", "knows_store", "wanted_products", "comment"]);

    const knows = tap(never, "knows_store", "knows_location");
    expect(keys(knows)).toContain("why_not_yet");

    // Voltar a primeira para "várias vezes" esconde o "conhece" — e com ele o
    // motivo, mesmo com "conhece e sei onde fica" ainda marcado no rascunho.
    const changedMind = tap(knows, "bought_before", "many_times");
    expect(keys(changedMind)).not.toContain("knows_store");
    expect(keys(changedMind)).not.toContain("why_not_yet");
  });
});

describe("toggleOption", () => {
  it("escolha única troca, e tocar de novo na marcada desmarca", () => {
    let draft = tap(emptyDraft(), "bought_before", "never", "many_times");
    expect(answerOf(draft, "bought_before").optionKeys).toEqual(["many_times"]);

    draft = tap(draft, "bought_before", "many_times");
    expect(answerOf(draft, "bought_before").optionKeys).toEqual([]);
  });

  it("múltipla acumula e desmarca uma por vez", () => {
    const draft = tap(emptyDraft(), "wanted_products", "toys", "gifts", "toys");
    expect(answerOf(draft, "wanted_products").optionKeys).toEqual(["gifts"]);
  });

  it("desmarcar o 'Outro' apaga o texto dele", () => {
    let draft = tap(emptyDraft(), "wanted_products", "other");
    draft = {
      ...draft,
      answers: { ...draft.answers, wanted_products: { optionKeys: ["other"], text: "Panela" } },
    };
    expect(selectedTextOption(question("wanted_products"), answerOf(draft, "wanted_products"))?.key).toBe(
      "other",
    );

    draft = tap(draft, "wanted_products", "other");
    expect(answerOf(draft, "wanted_products")).toEqual({ optionKeys: [], text: "" });
  });
});

describe("selectedHints", () => {
  it("mostra o recado da opção marcada", () => {
    const draft = tap(tap(emptyDraft(), "bought_before", "never"), "knows_store", "heard_only");
    expect(selectedHints(question("knows_store"), answerOf(draft, "knows_store"))).toEqual([
      "Explique: Rua Paranaguá, 663, pertinho do Correios.",
    ]);
  });
});

describe("draftGaps", () => {
  it("em branco faltam as obrigatórias à vista e o perfil; a aberta opcional não conta", () => {
    const gaps = draftGaps(natalSurvey, emptyDraft());
    expect(gaps).toEqual({
      questionKeys: ["bought_before", "wanted_products"],
      gender: true,
      ageRange: true,
    });
    expect(gapCount(gaps)).toBe(4);
  });

  it("pesquisa sem perfil não cobra gênero nem idade", () => {
    const gaps = draftGaps({ ...natalSurvey, collectsObservedProfile: false }, emptyDraft());
    expect(gaps.gender).toBe(false);
    expect(gaps.ageRange).toBe(false);
  });

  it("completa não falta nada", () => {
    let draft = tap(emptyDraft(), "bought_before", "many_times");
    draft = tap(draft, "wanted_products", "toys");
    draft = tap(draft, "finds_what_wants", "usually");
    draft = { ...draft, gender: CUSTOMER_GENDER.Male, ageRange: OBSERVED_AGE_RANGE.From60 };
    expect(gapCount(draftGaps(natalSurvey, draft))).toBe(0);
  });
});

describe("buildPayload", () => {
  it("manda só o que está à vista, opções na ordem da pesquisa e o texto só do 'Outro' marcado", () => {
    let draft = tap(emptyDraft(), "bought_before", "never");
    draft = tap(draft, "knows_store", "knows_location");
    draft = tap(draft, "why_not_yet", "other");
    draft.answers.why_not_yet = { ...draft.answers.why_not_yet, text: "  Não abre domingo " };
    draft = tap(draft, "wanted_products", "other", "toys");
    draft.answers.wanted_products = { ...draft.answers.wanted_products, text: "Panelas" };
    draft = {
      ...draft,
      gender: CUSTOMER_GENDER.Female,
      ageRange: OBSERVED_AGE_RANGE.UpTo17,
      notes: "  veio com a mãe ",
    };

    expect(buildPayload(natalSurvey, draft, "abc")).toEqual({
      clientRequestId: "abc",
      observedGender: CUSTOMER_GENDER.Female,
      observedAgeRange: OBSERVED_AGE_RANGE.UpTo17,
      notes: "veio com a mãe",
      answers: [
        { questionKey: "bought_before", optionKeys: ["never"], text: null },
        { questionKey: "knows_store", optionKeys: ["knows_location"], text: null },
        { questionKey: "why_not_yet", optionKeys: ["other"], text: "Não abre domingo" },
        { questionKey: "wanted_products", optionKeys: ["toys", "other"], text: "Panelas" },
      ],
    });
  });

  it("pergunta respondida e depois escondida fica de fora", () => {
    let draft = tap(emptyDraft(), "bought_before", "never");
    draft = tap(draft, "knows_store", "heard_only");
    draft = tap(draft, "bought_before", "many_times");
    draft = tap(draft, "finds_what_wants", "rarely");

    const sent = buildPayload(natalSurvey, draft, "x").answers.map((a) => a.questionKey);
    expect(sent).toEqual(["bought_before", "finds_what_wants"]);
  });

  it("pergunta aberta vai como texto, sem opção; em branco não vai", () => {
    const filled = { ...emptyDraft(), answers: { comment: { optionKeys: [], text: " gostei " } } };
    expect(buildPayload(natalSurvey, filled, "x").answers).toEqual([
      { questionKey: "comment", optionKeys: [], text: "gostei" },
    ]);

    const blank = { ...emptyDraft(), answers: { comment: { optionKeys: [], text: "   " } } };
    expect(buildPayload(natalSurvey, blank, "x").answers).toEqual([]);
  });

  it("pesquisa sem perfil manda zero e observação em branco vai nula", () => {
    const draft = { ...emptyDraft(), gender: CUSTOMER_GENDER.Male, notes: "  " };
    const payload = buildPayload({ ...natalSurvey, collectsObservedProfile: false }, draft, "x");
    expect(payload.observedGender).toBe(CUSTOMER_GENDER.NotInformed);
    expect(payload.observedAgeRange).toBe(OBSERVED_AGE_RANGE.NotObserved);
    expect(payload.notes).toBeNull();
  });
});

describe("describeResponse", () => {
  it("resume perfil e primeira resposta, com o enum por nome ou por código", () => {
    const response: SurveyResponseDto = {
      id: 3,
      surveyKey: "natal-2026",
      number: 12,
      answeredAt: "2026-12-12T09:30:00",
      observedGender: "Female",
      observedAgeRange: 3,
      answers: [
        {
          questionKey: "bought_before",
          optionKey: "never",
          questionLabel: "Já comprou?",
          optionLabel: "Nunca entrei na loja",
        },
      ],
    };
    expect(describeResponse(response)).toEqual({
      profile: "Feminino, 35–59",
      firstAnswer: "Nunca entrei na loja",
    });
    expect(describeResponse({ ...response, observedGender: 0, observedAgeRange: 0, answers: [] })).toEqual({
      profile: "",
      firstAnswer: "",
    });
  });
});

describe("formatAnsweredAt", () => {
  it("recorta dia, mês e hora da string da API, sem passar pelo fuso do aparelho", () => {
    expect(formatAnsweredAt("2026-12-12T09:30:59")).toBe("12/12 09:30");
    expect(formatAnsweredAt("2026-12-12T23:59:59.123")).toBe("12/12 23:59");
    expect(formatAnsweredAt("lixo")).toBe("");
  });
});
