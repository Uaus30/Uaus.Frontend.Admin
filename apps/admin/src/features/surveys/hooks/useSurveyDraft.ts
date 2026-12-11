import { useMemo, useState } from "react";
import type { CustomerGenderCode, ObservedAgeRangeCode } from "@workspace/api-client-react";
import {
  PROFILE_ANCHOR,
  answerOf,
  draftGaps,
  emptyDraft,
  questionAnchor,
  toggleOption,
  visibleQuestions,
} from "../lib/survey-rules";
import type { DraftAnswer, SurveyDraft, SurveyDto } from "../types";

/** Resultado da conferência antes de enviar: o que faltava, para a tela rolar até lá. */
export type SubmitAttempt = { ok: true } | { ok: false; firstGap: string };

const NO_GAPS = { questionKeys: [], gender: false, ageRange: false };

/**
 * useSurveyDraft
 *
 * O rascunho de uma entrevista e as mãos que mexem nele: marcar opção, digitar
 * o texto, anotar o perfil. É o mesmo na entrevista nova (`useSurveyForm`) e na
 * correção da gravada (`useSurveyResponseEdit`, 11/12/2026) — as duas telas
 * desenham os mesmos cartões, e regra de visibilidade copiada em dois lugares
 * diverge no primeiro ajuste.
 *
 * O que falta só aparece depois de `check()` (o toque em "Salvar"): pergunta
 * pintada de vermelho enquanto a pessoa ainda fala é ruído.
 */
export function useSurveyDraft(survey: SurveyDto | null, initial: () => SurveyDraft = emptyDraft) {
  const [draft, setDraft] = useState<SurveyDraft>(initial);
  const [showGaps, setShowGaps] = useState(false);

  const questions = useMemo(() => (survey ? visibleQuestions(survey, draft) : []), [survey, draft]);
  const gaps = useMemo(() => (survey ? draftGaps(survey, draft) : NO_GAPS), [survey, draft]);

  function updateAnswer(questionKey: string, update: (answer: DraftAnswer) => DraftAnswer) {
    setDraft((current) => ({
      ...current,
      answers: { ...current.answers, [questionKey]: update(answerOf(current, questionKey)) },
    }));
  }

  /** Marca ou desmarca uma opção da pergunta. */
  function toggle(questionKey: string, optionKey: string) {
    const question = survey?.questions.find((q) => q.key === questionKey);
    if (!question) return;
    updateAnswer(questionKey, (answer) => toggleOption(question, answer, optionKey));
  }

  /** O texto da pergunta aberta ou do "Outro". */
  function setText(questionKey: string, text: string) {
    updateAnswer(questionKey, (answer) => ({ ...answer, text }));
  }

  const setGender = (gender: CustomerGenderCode | null) => setDraft((current) => ({ ...current, gender }));
  const setAgeRange = (ageRange: ObservedAgeRangeCode | null) =>
    setDraft((current) => ({ ...current, ageRange }));
  const setNotes = (notes: string) => setDraft((current) => ({ ...current, notes }));

  /**
   * Confere antes de enviar. Faltando algo, marca o que falta e devolve a âncora
   * do primeiro, para a tela rolar até ele.
   */
  function check(): SubmitAttempt {
    if (gaps.questionKeys.length > 0 || gaps.gender || gaps.ageRange) {
      setShowGaps(true);
      const firstGap = gaps.questionKeys[0] ? questionAnchor(gaps.questionKeys[0]) : PROFILE_ANCHOR;
      return { ok: false, firstGap };
    }
    return { ok: true };
  }

  /** Volta ao rascunho em branco, sem marcas de "falta". */
  function reset() {
    setDraft(emptyDraft());
    setShowGaps(false);
  }

  return {
    draft,
    questions,
    gaps,
    showGaps,
    toggle,
    setText,
    setGender,
    setAgeRange,
    setNotes,
    check,
    reset,
  };
}
