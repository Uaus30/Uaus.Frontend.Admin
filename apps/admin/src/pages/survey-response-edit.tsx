import { useRef } from "react";
import { ArrowLeft, Lock, RefreshCw } from "lucide-react";
import { Redirect, useLocation, useParams } from "wouter";
import { Button, Skeleton, usePageTitle } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { BackLink } from "@/components/back-link";
import { screenHistory } from "@/lib/screen-history";
import {
  useSurveyResponseEdit,
  useSurveyResponseToEdit,
} from "@/features/surveys/hooks/useSurveyResponseEdit";
import { formatAnsweredAt, gapCount } from "@/features/surveys/lib/survey-rules";
import { surveyResultsPath } from "@/features/surveys/surveys-route";
import { SurveyFormFields } from "@/features/surveys/components/SurveyFormFields";
import { SurveySubmitBar } from "@/features/surveys/components/SurveySubmitBar";
import type { SurveyDto, SurveyResponseDto } from "@/features/surveys/types";

/** Rola até o elemento, se o navegador souber (o jsdom dos testes não sabe). */
function scrollToAnchor(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block: "center" });
}

/** O formulário já preenchido. Só monta com a pesquisa e a entrevista na mão: o rascunho nasce delas. */
function EditForm({
  survey,
  response,
  scrollToTop,
}: {
  survey: SurveyDto;
  response: SurveyResponseDto;
  scrollToTop: () => void;
}) {
  const [, navigate] = useLocation();
  const form = useSurveyResponseEdit(survey, response, {
    // O `<main>` que rola é o mesmo nas duas telas: sem subir antes, os
    // resultados abririam na altura do "Salvar", no meio dos gráficos (smoke de
    // 11/12/2026).
    onSaved: () => {
      scrollToTop();
      // Sem empilhar: o voltar reabriria a correção que acabou de ser gravada.
      const results = surveyResultsPath(survey.key);
      if (!screenHistory.goBackTo(results)) navigate(results, { replace: true });
    },
  });

  const handleSubmit = () => {
    const attempt = form.submit();
    if (!attempt.ok) scrollToAnchor(attempt.firstGap);
  };

  return (
    <>
      <SurveyFormFields
        survey={survey}
        draft={form.draft}
        questions={form.questions}
        gaps={form.gaps}
        showGaps={form.showGaps}
        disabled={form.isSaving || !survey.isOpen}
        onToggle={form.toggle}
        onText={form.setText}
        onGender={form.setGender}
        onAgeRange={form.setAgeRange}
        onNotes={form.setNotes}
      />

      {survey.isOpen && (
        <SurveySubmitBar
          gapCount={gapCount(form.gaps)}
          showGaps={form.showGaps}
          isSaving={form.isSaving}
          onSubmit={handleSubmit}
          submitLabel="Salvar correção"
        />
      )}
    </>
  );
}

/**
 * A correção de uma entrevista gravada (11/12/2026), aberta pelo "Editar" da
 * última entrevista nos resultados: os mesmos cartões do formulário, já
 * preenchidos. Salvou, volta aos resultados.
 */
export default function SurveyResponseEditPage() {
  const { key = "", id = "" } = useParams<{ key: string; id: string }>();
  const responseId = Number(id);
  const page = useSurveyResponseToEdit(key, responseId);
  const top = useRef<HTMLDivElement>(null);
  const { survey, response } = page;
  usePageTitle(response ? `Corrigir resposta nº ${response.number}` : "Corrigir resposta");

  const back = (
    <BackLink
      href={surveyResultsPath(key)}
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Resultados
    </BackLink>
  );

  if (page.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  // Quem corrige a resposta do site é quem respondeu, pelo mesmo link.
  if (survey?.isPublic) return <Redirect to={surveyResultsPath(key)} replace />;

  if (!survey || !response || page.isMismatch) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
        {back}
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          {page.isMismatch
            ? "Esta resposta é de outra pesquisa."
            : `Não foi possível abrir a resposta. ${describeApiError(page.loadError)}`}
        </p>
        {!page.isMismatch && (
          <Button type="button" variant="outline" className="self-start" onClick={page.reload}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Tentar de novo
          </Button>
        )}
      </div>
    );
  }

  return (
    <div ref={top} className="mx-auto flex w-full max-w-xl scroll-mt-4 flex-col gap-4">
      <div>
        {back}
        <h1 className="mt-1 text-2xl font-display font-bold text-foreground sm:text-3xl">
          Corrigir resposta nº {response.number}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {survey.title} · gravada em {formatAnsweredAt(response.answeredAt)}
        </p>
      </div>

      {!survey.isOpen && (
        <p className="flex items-center gap-2 rounded-xl border border-border bg-muted p-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          Pesquisa encerrada: as respostas não podem mais ser corrigidas.
        </p>
      )}

      <EditForm
        survey={survey}
        response={response}
        scrollToTop={() => top.current?.scrollIntoView?.({ block: "start" })}
      />
    </div>
  );
}
