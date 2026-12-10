import { AlertCircle, Lightbulb } from "lucide-react";
import { SURVEY_QUESTION_TYPE } from "@workspace/api-client-react";
import { Input, Textarea, cn } from "@workspace/ui";
import { questionAnchor, questionType, selectedHints, selectedTextOption } from "../lib/survey-rules";
import type { DraftAnswer, SurveyQuestionDto } from "../types";
import { SurveyChoiceButton } from "./SurveyChoiceButton";

/** Limite do texto digitado: o da coluna `survey_response_answers.text_value`. */
const TEXT_MAX_LENGTH = 300;

interface SurveyQuestionCardProps {
  /** Posição entre as perguntas à vista, a partir de 1. */
  number: number;
  question: SurveyQuestionDto;
  answer: DraftAnswer;
  /** Obrigatória sem resposta depois do toque em "Salvar". */
  missing: boolean;
  onToggle: (optionKey: string) => void;
  onText: (text: string) => void;
}

/**
 * Uma pergunta: o texto para ler em voz alta, a dica do entrevistador, as opções
 * em botões e, quando a opção marcada pede, o campo para completar.
 *
 * O recado da opção marcada (ex.: "Explique: Rua Paranaguá, 663...") aparece em
 * âmbar logo abaixo — é instrução para agir agora, como as instruções de
 * recebimento da compra.
 */
export function SurveyQuestionCard({
  number,
  question,
  answer,
  missing,
  onToggle,
  onText,
}: SurveyQuestionCardProps) {
  const type = questionType(question);
  const isMultiple = type === SURVEY_QUESTION_TYPE.MultipleChoice;
  const labelId = `${questionAnchor(question.key)}-label`;
  const textOption = selectedTextOption(question, answer);
  const hints = selectedHints(question, answer);

  return (
    <section
      id={questionAnchor(question.key)}
      aria-labelledby={labelId}
      className={cn(
        "scroll-mt-4 rounded-xl border bg-card p-4 shadow-sm",
        missing ? "border-destructive ring-1 ring-destructive/40" : "border-border",
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Pergunta {number}
        {isMultiple && " · marque quantas quiser"}
        {!question.required && " · opcional"}
      </p>
      <h2 id={labelId} className="mt-1 text-lg font-semibold leading-snug text-foreground">
        {question.label}
      </h2>
      {question.hint && <p className="mt-1 text-sm text-muted-foreground">{question.hint}</p>}

      {type === SURVEY_QUESTION_TYPE.Text ? (
        <Textarea
          aria-labelledby={labelId}
          className="mt-3 text-base"
          rows={3}
          maxLength={TEXT_MAX_LENGTH}
          value={answer.text}
          onChange={(event) => onText(event.target.value)}
        />
      ) : (
        <div
          role={isMultiple ? "group" : "radiogroup"}
          aria-labelledby={labelId}
          className={cn("mt-3 grid gap-2", isMultiple && "grid-cols-2")}
        >
          {question.options.map((option) => (
            <SurveyChoiceButton
              key={option.key}
              role={isMultiple ? "checkbox" : "radio"}
              label={option.label}
              selected={answer.optionKeys.includes(option.key)}
              onClick={() => onToggle(option.key)}
            />
          ))}
        </div>
      )}

      {textOption && (
        <Input
          aria-label={`${textOption.label}: qual?`}
          placeholder={`${textOption.label}: qual? (opcional)`}
          className="mt-2 h-12 text-base"
          maxLength={TEXT_MAX_LENGTH}
          value={answer.text}
          onChange={(event) => onText(event.target.value)}
        />
      )}

      {hints.map((hint) => (
        <p
          key={hint}
          className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
        >
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {hint}
        </p>
      ))}

      {missing && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-destructive">
          <AlertCircle className="h-4 w-4" aria-hidden />
          Responda esta pergunta.
        </p>
      )}
    </section>
  );
}
