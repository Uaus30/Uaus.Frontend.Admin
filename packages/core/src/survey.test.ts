import { describe, expect, it } from "vitest";
import {
  buildSurveyAnswers,
  isMultipleSurveyQuestion,
  isTextSurveyQuestion,
  surveyDraftFromRows,
  toggleSurveyOption,
  visibleSurveyQuestions,
  type SurveyRuleQuestion,
} from "./survey";

const option = (key: string, allowsText = false) => ({ key, allowsText });

const QUESTIONS: SurveyRuleQuestion[] = [
  {
    key: "visited",
    type: "SingleChoice",
    required: true,
    options: [option("yes"), option("never")],
  },
  {
    key: "why",
    type: "SingleChoice",
    required: true,
    options: [option("time"), option("other", true)],
    showIf: { questionKey: "visited", optionKeys: ["never"] },
  },
  {
    key: "when",
    type: "MultipleChoice",
    required: false,
    options: [option("morning"), option("night")],
    showIf: { questionKey: "why", optionKeys: ["time"] },
  },
  {
    key: "idea",
    type: "Text",
    required: false,
    options: [],
    showIf: { questionKey: "visited", optionKeys: ["yes"] },
  },
];

const picked = (...optionKeys: string[]) => ({ optionKeys, text: "" });
const keys = (questions: SurveyRuleQuestion[]) => questions.map((q) => q.key);

describe("visibleSurveyQuestions", () => {
  it("segue a resposta e encadeia a condição", () => {
    expect(keys(visibleSurveyQuestions(QUESTIONS, {}))).toEqual(["visited"]);
    expect(keys(visibleSurveyQuestions(QUESTIONS, { visited: picked("yes") }))).toEqual(["visited", "idea"]);
    expect(
      keys(visibleSurveyQuestions(QUESTIONS, { visited: picked("never"), why: picked("time") })),
    ).toEqual(["visited", "why", "when"]);
    // "why" ficou escondida: a resposta antiga dela não pode trazer "when" de volta.
    expect(keys(visibleSurveyQuestions(QUESTIONS, { visited: picked("yes"), why: picked("time") }))).toEqual([
      "visited",
      "idea",
    ]);
  });
});

describe("buildSurveyAnswers", () => {
  it("manda só o que está à vista e respondido", () => {
    expect(
      buildSurveyAnswers(QUESTIONS, {
        visited: picked("never"),
        why: { optionKeys: ["other"], text: "  correria " },
        idea: { optionKeys: [], text: "sugestão de quando dizia que foi" },
      }),
    ).toEqual([
      { questionKey: "visited", optionKeys: ["never"], text: null },
      { questionKey: "why", optionKeys: ["other"], text: "correria" },
    ]);
  });

  it("texto só com espaço não é resposta", () => {
    expect(
      buildSurveyAnswers(QUESTIONS, { visited: picked("yes"), idea: { optionKeys: [], text: "   " } }),
    ).toHaveLength(1);
  });

  it("o gravado volta igual pela ida e volta", () => {
    const rows = [
      { questionKey: "visited", optionKey: "never" },
      { questionKey: "why", optionKey: "time" },
      { questionKey: "when", optionKey: "morning" },
      { questionKey: "when", optionKey: "night" },
    ];
    expect(buildSurveyAnswers(QUESTIONS, surveyDraftFromRows(rows)).map((a) => a.optionKeys)).toEqual([
      ["never"],
      ["time"],
      ["morning", "night"],
    ]);
  });
});

describe("toggleSurveyOption", () => {
  it("escolha única troca e desmarca; sair do Outro apaga o texto", () => {
    const why = QUESTIONS[1];
    const other = { optionKeys: ["other"], text: "correria" };
    expect(toggleSurveyOption(why, other, "time")).toEqual({ optionKeys: ["time"], text: "" });
    expect(toggleSurveyOption(why, picked("time"), "time").optionKeys).toEqual([]);
  });

  it("múltipla acumula", () => {
    expect(toggleSurveyOption(QUESTIONS[2], picked("morning"), "night").optionKeys).toEqual([
      "morning",
      "night",
    ]);
  });
});

describe("tipo da pergunta", () => {
  it("aceita o nome e o código", () => {
    expect(isTextSurveyQuestion({ ...QUESTIONS[3], type: 3 })).toBe(true);
    expect(isMultipleSurveyQuestion({ ...QUESTIONS[2], type: 2 })).toBe(true);
    expect(isTextSurveyQuestion(QUESTIONS[0])).toBe(false);
  });
});
