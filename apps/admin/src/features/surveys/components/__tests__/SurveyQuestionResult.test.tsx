import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SurveyQuestionResultDto } from "@workspace/api-client-react";
import { SurveyQuestionResult } from "../SurveyQuestionResult";

/** O cartão de resultado de uma pergunta (11/12/2026), com o formato da API. */

afterEach(cleanup);

const wanted: SurveyQuestionResultDto = {
  key: "wanted_products",
  label: "Quando você ouve falar da Máximo 30, quais tipos de produtos você gostaria de encontrar lá?",
  type: "MultipleChoice",
  respondents: 4,
  options: [
    { key: "toys", label: "Brinquedos", count: 1 },
    { key: "gifts", label: "Presentes", count: 3 },
    { key: "other", label: "Outro", count: 2 },
  ],
  texts: Array.from({ length: 7 }, (_, i) => ({
    responseId: 100 - i,
    optionLabel: "Outro",
    text: `Texto ${i + 1}`,
    answeredAt: `2026-12-12T1${i}:00:00`,
  })),
};

describe("SurveyQuestionResult", () => {
  it("escreve a base, e cada barra com o número e a porcentagem, do mais citado ao menos", () => {
    render(<SurveyQuestionResult number={5} question={wanted} />);

    expect(screen.getByText("Pergunta 5")).toBeTruthy();
    expect(screen.getByText(/4 pessoas responderam\. Cada pessoa marca quantas quiser/)).toBeTruthy();

    const bars = within(screen.getByRole("list", { name: wanted.label })).getAllByRole("listitem");
    expect(bars.map((bar) => bar.textContent)).toEqual([
      "Presentes3 · 75%",
      "Outro2 · 50%",
      "Brinquedos1 · 25%",
    ]);
  });

  it("mostra cinco textos com a opção de onde vieram, e o resto no Ver todos", () => {
    render(<SurveyQuestionResult number={5} question={wanted} />);

    expect(screen.getAllByText(/^“Texto \d”$/)).toHaveLength(5);
    expect(screen.getAllByText(/^Outro · \d{2}\/12/).length).toBe(5);

    fireEvent.click(screen.getByRole("button", { name: "Ver todos (7)" }));
    expect(screen.getAllByText(/^“Texto \d”$/)).toHaveLength(7);
  });

  it("a pergunta aberta não tem barras, só o que as pessoas disseram", () => {
    const suggestion: SurveyQuestionResultDto = {
      key: "suggestion",
      label: "Tem alguma sugestão para a Máximo 30 ficar melhor?",
      type: "Text",
      respondents: 1,
      options: [],
      texts: [{ responseId: 9, text: "Abrir no domingo", answeredAt: "2026-12-12T10:00:00" }],
    };

    render(<SurveyQuestionResult number={10} question={suggestion} />);

    expect(screen.getByText("1 resposta.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: suggestion.label })).toBeNull();
    expect(screen.getByText("“Abrir no domingo”")).toBeTruthy();
    expect(screen.getByText("12/12 10:00")).toBeTruthy();
  });

  it("pergunta condicional que ninguém viu ainda diz que ninguém respondeu, sem barras vazias", () => {
    render(
      <SurveyQuestionResult
        number={2}
        question={{
          ...wanted,
          respondents: 0,
          options: wanted.options.map((o) => ({ ...o, count: 0 })),
          texts: [],
        }}
      />,
    );

    expect(screen.getByText("Ninguém respondeu ainda.")).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
