import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { selectedSurveyTextOption } from "@workspace/core";
import type { SurveyWizard } from "../hooks/useSurveyWizard";
import { SurveyOption } from "./SurveyOption";

/** O tamanho da coluna na API (`SurveyResponseAnswer.TextMaxLength`). */
const TEXT_MAX_LENGTH = 300;

const FIELD_CLASS =
  "w-full rounded-2xl border-2 border-border bg-white px-4 py-3 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15";

type SurveyStepProps = Pick<
  SurveyWizard,
  "question" | "answer" | "isText" | "isMultiple" | "isFirst" | "choose" | "setText"
> & {
  /** O recado da pesquisa, acima da primeira pergunta. */
  intro?: string | null;
};

/**
 * Uma pergunta na tela. Quem usa leitor de tela ouve a pergunta nova porque o
 * foco vai para o título a cada troca — menos na primeira, que é a chegada na
 * página.
 */
export function SurveyStep({
  question,
  answer,
  isText,
  isMultiple,
  isFirst,
  choose,
  setText,
  intro,
}: SurveyStepProps) {
  const reduceMotion = useReducedMotion();
  const title = useRef<HTMLHeadingElement>(null);
  // Só a primeira pergunta é chegada: a que vem depois de um recado também monta do
  // zero, e precisa do foco.
  const isArrival = useRef(isFirst);

  useEffect(() => {
    if (isArrival.current) {
      isArrival.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
  }, [question.key]);

  const textOption = selectedSurveyTextOption(question, answer);
  const titleId = `pergunta-${question.key}`;

  return (
    <motion.section
      key={question.key}
      initial={reduceMotion ? false : { opacity: 0, x: 28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="flex flex-col gap-5"
    >
      {isFirst && intro && <p className="text-base text-muted-foreground">{intro}</p>}
      <div>
        <h1
          id={titleId}
          ref={title}
          tabIndex={-1}
          className="text-2xl leading-tight font-extrabold text-balance text-foreground outline-none sm:text-3xl"
        >
          {question.label}
        </h1>
        {(question.hint || isMultiple) && (
          <p className="mt-2 text-sm text-muted-foreground">{question.hint ?? "Pode marcar mais de uma."}</p>
        )}
      </div>

      {isText ? (
        <textarea
          aria-labelledby={titleId}
          rows={4}
          maxLength={TEXT_MAX_LENGTH}
          className={FIELD_CLASS}
          placeholder="Escreva aqui (opcional)"
          value={answer.text}
          onChange={(event) => setText(event.target.value)}
        />
      ) : (
        <div
          role={isMultiple ? "group" : "radiogroup"}
          aria-labelledby={titleId}
          className="flex flex-col gap-3"
        >
          {question.options.map((option) => (
            <SurveyOption
              key={option.key}
              label={option.label}
              selected={answer.optionKeys.includes(option.key)}
              multiple={isMultiple}
              onSelect={() => choose(option.key)}
            />
          ))}
          {textOption && (
            <input
              aria-label={`${textOption.label}: qual?`}
              maxLength={TEXT_MAX_LENGTH}
              className={FIELD_CLASS}
              placeholder="Qual? (opcional)"
              value={answer.text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </div>
      )}
    </motion.section>
  );
}
