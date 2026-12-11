import type { SurveyQuestionResultDto } from "@workspace/api-client-react";
import { isMultipleChoice, isTextQuestion, questionBars } from "../lib/survey-results";
import { SurveyBarList } from "./SurveyBarList";
import { SurveyTextList } from "./SurveyTextList";

interface SurveyQuestionResultProps {
  /** Posição na pesquisa, a partir de 1 (todas as perguntas, não só as que a pessoa viu). */
  number: number;
  question: SurveyQuestionResultDto;
}

/** "12 pessoas responderam", com o singular certo. */
function describeBase(respondents: number): string {
  if (respondents === 0) return "Ninguém respondeu ainda.";
  return respondents === 1 ? "1 pessoa respondeu." : `${respondents} pessoas responderam.`;
}

/**
 * O resultado de uma pergunta: o texto que o entrevistador leu, a base (quem
 * respondeu — a pergunta condicional só aparece para parte das pessoas) e as
 * barras; embaixo, o que foi digitado. A pergunta aberta não tem barras, só a
 * lista do que as pessoas disseram.
 */
export function SurveyQuestionResult({ number, question }: SurveyQuestionResultProps) {
  const isText = isTextQuestion(question);
  const multiple = isMultipleChoice(question);

  return (
    <section
      aria-labelledby={`survey-result-${question.key}`}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pergunta {number}</p>
        <h2 id={`survey-result-${question.key}`} className="mt-1 text-base font-semibold leading-snug">
          {question.label}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isText
            ? question.texts.length === 0
              ? "Ninguém respondeu ainda."
              : `${question.respondents} ${question.respondents === 1 ? "resposta" : "respostas"}.`
            : describeBase(question.respondents)}
          {multiple && question.respondents > 0 && " Cada pessoa marca quantas quiser: a soma passa de 100%."}
        </p>
      </div>

      {!isText && question.respondents > 0 && (
        <SurveyBarList bars={questionBars(question)} label={question.label} />
      )}

      <SurveyTextList texts={question.texts} showOption={!isText} />
    </section>
  );
}
