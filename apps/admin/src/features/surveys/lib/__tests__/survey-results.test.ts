import { describe, expect, it } from "vitest";
import type { SurveyQuestionResultDto, SurveyResultsDto } from "@workspace/api-client-react";
import { describePeriod, formatDay, formatShare, profileBars, questionBars } from "../survey-results";

/**
 * As regras da tela de resultados (11/12/2026), com o formato que a API manda:
 * tipos e enums por NOME (`JsonStringEnumConverter`) e datas omitidas sem
 * entrevista (`WhenWritingNull`).
 */

const single: SurveyQuestionResultDto = {
  key: "passes_by",
  label: "Com que frequência você geralmente passa na frente da loja?",
  type: "SingleChoice",
  respondents: 10,
  options: [
    { key: "often", label: "Quase todo dia", count: 2 },
    { key: "sometimes", label: "Às vezes", count: 3 },
    { key: "rarely", label: "Quase nunca", count: 5 },
  ],
  texts: [],
};

const multiple: SurveyQuestionResultDto = {
  key: "wanted_products",
  label: "Quando você ouve falar da Máximo 30, quais tipos de produtos você gostaria de encontrar lá?",
  type: "MultipleChoice",
  respondents: 4,
  options: [
    { key: "toys", label: "Brinquedos", count: 1 },
    { key: "gifts", label: "Presentes", count: 3 },
    { key: "pet", label: "Pet", count: 1 },
    { key: "other", label: "Outro", count: 0 },
  ],
  texts: [],
};

function results(overrides: Partial<SurveyResultsDto> = {}): SurveyResultsDto {
  return {
    surveyKey: "natal-2026",
    title: "Entrega do cupom de Natal",
    isOpen: true,
    totalResponses: 4,
    todayResponses: 1,
    firstAnsweredAt: "2026-12-10T09:00:00",
    lastAnsweredAt: "2026-12-12T17:45:00",
    questions: [single, multiple],
    genders: [
      { gender: "Female", count: 3 },
      { gender: "Male", count: 1 },
    ],
    ageRanges: [
      { ageRange: "UpTo17", count: 0 },
      { ageRange: "From18To34", count: 2 },
      { ageRange: "From35To59", count: 2 },
      { ageRange: "From60", count: 0 },
    ],
    notes: [],
    ...overrides,
  };
}

describe("questionBars", () => {
  it("escolha única mantém a ordem da pesquisa, que é uma escala", () => {
    expect(questionBars(single).map((bar) => bar.key)).toEqual(["often", "sometimes", "rarely"]);
  });

  it("múltipla escolha vai do mais citado ao menos citado, e o empate mantém a ordem da pesquisa", () => {
    expect(questionBars(multiple).map((bar) => bar.key)).toEqual(["gifts", "toys", "pet", "other"]);
  });

  it("a porcentagem é sobre quem respondeu a pergunta, e a múltipla passa de 100% somada", () => {
    expect(questionBars(single).map((bar) => bar.share)).toEqual([0.2, 0.3, 0.5]);
    expect(questionBars(multiple).find((bar) => bar.key === "gifts")?.share).toBe(0.75);
    expect(questionBars(multiple).reduce((sum, bar) => sum + bar.share, 0)).toBeGreaterThan(1);
  });

  it("sem ninguém respondendo, a fatia é zero e não NaN", () => {
    const empty = { ...single, respondents: 0, options: single.options.map((o) => ({ ...o, count: 0 })) };

    expect(questionBars(empty).every((bar) => bar.share === 0)).toBe(true);
  });
});

describe("profileBars", () => {
  it("lê os enums por nome, com os rótulos do sistema e a fatia sobre o total da dimensão", () => {
    const { genders, ageRanges } = profileBars(results());

    expect(genders.map((bar) => [bar.label, bar.count, bar.share])).toEqual([
      ["Feminino", 3, 0.75],
      ["Masculino", 1, 0.25],
    ]);
    expect(ageRanges.map((bar) => bar.label)).toEqual(["Até 17", "18–34", "35–59", "60+"]);
    expect(ageRanges[1].share).toBe(0.5);
  });

  it("pesquisa sem perfil não tem barras", () => {
    expect(profileBars(results({ genders: [], ageRanges: [] }))).toEqual({ genders: [], ageRanges: [] });
  });
});

describe("formatação", () => {
  it("porcentagem arredondada ao inteiro", () => {
    expect(formatShare(0.333)).toBe("33%");
    expect(formatShare(2 / 3)).toBe("67%");
    expect(formatShare(0)).toBe("0%");
  });

  it("o dia sai recortado da string, sem passar por Date (armadilha 8)", () => {
    expect(formatDay("2026-12-10T23:30:00")).toBe("10/12");
    expect(formatDay(undefined)).toBe("");
  });

  it("o período diz de quando a quando, ou o dia só, e some sem entrevista", () => {
    expect(describePeriod(results())).toBe("de 10/12 a 12/12");
    expect(describePeriod(results({ lastAnsweredAt: "2026-12-10T18:00:00" }))).toBe("em 10/12");

    const empty = results({ totalResponses: 0 });
    delete empty.firstAnsweredAt;
    delete empty.lastAnsweredAt;
    expect(describePeriod(empty)).toBe("");
  });
});
