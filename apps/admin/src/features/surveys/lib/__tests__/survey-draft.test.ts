import { describe, expect, it } from "vitest";
import { CUSTOMER_GENDER, OBSERVED_AGE_RANGE, type SurveyResponseDto } from "@workspace/api-client-react";
import { buildContent, buildPayload, draftFromResponse, visibleQuestions } from "../survey-rules";
import { natalSurvey } from "./survey-fixture";

/**
 * A correção de uma entrevista (11/12/2026) parte do rascunho montado a partir
 * do que a API devolve: uma linha por opção marcada, o texto na linha da
 * pergunta aberta ou do "Outro", e os enums por NOME.
 */

const stored: SurveyResponseDto = {
  id: 41,
  surveyKey: "natal-2026",
  number: 12,
  answeredAt: "2026-12-12T09:30:00",
  observedGender: "Male",
  observedAgeRange: "From35To59",
  notes: "Veio de bicicleta",
  answers: [
    {
      questionKey: "bought_before",
      optionKey: "never",
      questionLabel: "Q1",
      optionLabel: "Nunca entrei na loja",
    },
    { questionKey: "knows_store", optionKey: "knows_location", questionLabel: "Q2", optionLabel: "Conheço" },
    {
      questionKey: "why_not_yet",
      optionKey: "other",
      textValue: "Trabalho fora",
      questionLabel: "Q3",
      optionLabel: "Outro motivo",
    },
    { questionKey: "wanted_products", optionKey: "toys", questionLabel: "Q4", optionLabel: "Brinquedos" },
    {
      questionKey: "wanted_products",
      optionKey: "other",
      textValue: "Pesca",
      questionLabel: "Q4",
      optionLabel: "Outro",
    },
    { questionKey: "comment", textValue: "Abrir no domingo", questionLabel: "Q5" },
  ],
};

describe("draftFromResponse", () => {
  it("junta as linhas por pergunta, com o texto do Outro e da pergunta aberta", () => {
    const draft = draftFromResponse(stored);

    expect(draft.answers.wanted_products).toEqual({ optionKeys: ["toys", "other"], text: "Pesca" });
    expect(draft.answers.why_not_yet).toEqual({ optionKeys: ["other"], text: "Trabalho fora" });
    expect(draft.answers.comment).toEqual({ optionKeys: [], text: "Abrir no domingo" });
    expect(draft.gender).toBe(CUSTOMER_GENDER.Male);
    expect(draft.ageRange).toBe(OBSERVED_AGE_RANGE.From35To59);
    expect(draft.notes).toBe("Veio de bicicleta");
  });

  it("devolve as mesmas perguntas à vista da entrevista gravada", () => {
    const draft = draftFromResponse(stored);

    expect(visibleQuestions(natalSurvey, draft).map((q) => q.key)).toEqual([
      "bought_before",
      "knows_store",
      "why_not_yet",
      "wanted_products",
      "comment",
    ]);
  });

  it("perfil não anotado volta em branco, e não como uma escolha", () => {
    const draft = draftFromResponse({
      ...stored,
      observedGender: 0,
      observedAgeRange: "NotObserved",
      notes: null,
    });

    expect(draft.gender).toBeNull();
    expect(draft.ageRange).toBeNull();
    expect(draft.notes).toBe("");
  });

  it("ida e volta: o conteúdo enviado na correção é o que estava gravado", () => {
    const content = buildContent(natalSurvey, draftFromResponse(stored));

    expect(content).toEqual({
      observedGender: CUSTOMER_GENDER.Male,
      observedAgeRange: OBSERVED_AGE_RANGE.From35To59,
      notes: "Veio de bicicleta",
      answers: [
        { questionKey: "bought_before", optionKeys: ["never"], text: null },
        { questionKey: "knows_store", optionKeys: ["knows_location"], text: null },
        { questionKey: "why_not_yet", optionKeys: ["other"], text: "Trabalho fora" },
        { questionKey: "wanted_products", optionKeys: ["toys", "other"], text: "Pesca" },
        { questionKey: "comment", optionKeys: [], text: "Abrir no domingo" },
      ],
    });
  });

  it("opção que saiu da pesquisa não volta no envio", () => {
    const withRetired: SurveyResponseDto = {
      ...stored,
      answers: [
        ...stored.answers,
        { questionKey: "wanted_products", optionKey: "vhs", questionLabel: "Q4", optionLabel: "Fitas" },
      ],
    };

    const wanted = buildContent(natalSurvey, draftFromResponse(withRetired)).answers.find(
      (answer) => answer.questionKey === "wanted_products",
    );
    expect(wanted?.optionKeys).toEqual(["toys", "other"]);
  });
});

describe("buildPayload", () => {
  it("é o conteúdo mais a chave do aparelho", () => {
    const draft = draftFromResponse(stored);

    expect(buildPayload(natalSurvey, draft, "abc")).toEqual({
      ...buildContent(natalSurvey, draft),
      clientRequestId: "abc",
    });
  });
});
