import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { natalSurvey } from "../../lib/__tests__/survey-fixture";
import { SurveyQuestionCard } from "../SurveyQuestionCard";

const question = (key: string) => natalSurvey.questions.find((q) => q.key === key)!;

describe("SurveyQuestionCard", () => {
  it("escolha única vira radios; o toque avisa a opção", () => {
    const onToggle = vi.fn();
    render(
      <SurveyQuestionCard
        number={1}
        question={question("bought_before")}
        answer={{ optionKeys: ["never"], text: "" }}
        missing={false}
        onToggle={onToggle}
        onText={vi.fn()}
      />,
    );

    expect(screen.getByRole("radiogroup", { name: "Você já comprou alguma vez na Máximo 30?" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Nunca entrei na loja" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("radio", { name: "Sim, várias vezes" }));
    expect(onToggle).toHaveBeenCalledWith("many_times");
  });

  it("a opção marcada com recado mostra a instrução ao entrevistador", () => {
    render(
      <SurveyQuestionCard
        number={2}
        question={question("knows_store")}
        answer={{ optionKeys: ["heard_only"], text: "" }}
        missing={false}
        onToggle={vi.fn()}
        onText={vi.fn()}
      />,
    );

    expect(screen.getByText("Explique: Rua Paranaguá, 663, pertinho do Correios.")).toBeTruthy();
  });

  it("múltipla vira checkboxes e o 'Outro' marcado abre o campo de texto", () => {
    const onText = vi.fn();
    const { rerender } = render(
      <SurveyQuestionCard
        number={3}
        question={question("wanted_products")}
        answer={{ optionKeys: ["toys"], text: "" }}
        missing={false}
        onToggle={vi.fn()}
        onText={onText}
      />,
    );

    expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    expect(screen.queryByRole("textbox")).toBeNull();

    rerender(
      <SurveyQuestionCard
        number={3}
        question={question("wanted_products")}
        answer={{ optionKeys: ["toys", "other"], text: "" }}
        missing={false}
        onToggle={vi.fn()}
        onText={onText}
      />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Outro: qual?" }), { target: { value: "Panelas" } });
    expect(onText).toHaveBeenCalledWith("Panelas");
  });

  it("obrigatória sem resposta depois do Salvar diz o que fazer", () => {
    render(
      <SurveyQuestionCard
        number={1}
        question={question("bought_before")}
        answer={{ optionKeys: [], text: "" }}
        missing
        onToggle={vi.fn()}
        onText={vi.fn()}
      />,
    );

    expect(screen.getByText("Responda esta pergunta.")).toBeTruthy();
  });
});
