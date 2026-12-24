import { useRef } from "react";
import { ArrowLeft, BarChart3, Lock, RefreshCw, RotateCcw } from "lucide-react";
import { Link, Redirect, useParams } from "wouter";
import { Button, Skeleton, usePageTitle } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { BackLink } from "@/components/back-link";
import { useSurveyForm } from "@/features/surveys/hooks/useSurveyForm";
import { gapCount } from "@/features/surveys/lib/survey-rules";
import { SURVEYS_PATH, surveyResultsPath } from "@/features/surveys/surveys-route";
import { SurveyFormFields } from "@/features/surveys/components/SurveyFormFields";
import { SurveySubmitBar } from "@/features/surveys/components/SurveySubmitBar";
import { SurveyRecentResponses } from "@/features/surveys/components/SurveyRecentResponses";

/** Rola até o elemento, se o navegador souber (o jsdom dos testes não sabe). */
function scrollToAnchor(id: string, block: ScrollLogicalPosition) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block });
}

/**
 * O formulário de uma pesquisa (Marketing › Pesquisas › a pesquisa), feito para
 * o celular: perguntas em botões grandes, o perfil anotado de olho e o "Salvar"
 * preso ao pé. Gravou, o formulário volta em branco para a próxima pessoa.
 * Regras em `features/surveys/README.md`.
 */
export default function SurveyFormPage() {
  const { key = "" } = useParams<{ key: string }>();
  const top = useRef<HTMLDivElement>(null);
  const scrollToTop = () => top.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  const form = useSurveyForm(key, { onSaved: scrollToTop });
  usePageTitle(form.survey?.title ?? "Pesquisa");

  const handleSubmit = () => {
    const attempt = form.submit();
    if (!attempt.ok) scrollToAnchor(attempt.firstGap, "center");
  };

  const handleClear = () => {
    form.clear();
    scrollToTop();
  };

  if (form.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!form.survey) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          Não foi possível abrir a pesquisa. {describeApiError(form.loadError)}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={form.reload}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Tentar de novo
          </Button>
          <Button asChild variant="ghost">
            <BackLink href={SURVEYS_PATH}>Voltar às pesquisas</BackLink>
          </Button>
        </div>
      </div>
    );
  }

  const { survey, draft, gaps, showGaps } = form;

  // A pesquisa do site é respondida pela própria pessoa: aqui só há resultados.
  if (survey.isPublic) return <Redirect to={surveyResultsPath(survey.key)} replace />;

  return (
    <div ref={top} className="mx-auto flex w-full max-w-xl scroll-mt-4 flex-col gap-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <BackLink
            href={SURVEYS_PATH}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Pesquisas
          </BackLink>
          {/* Os gráficos e a correção da última entrevista (11/12/2026). No canto de cima, a pedido do dono:
              longe do "Salvar", para não ser tocado no meio de uma entrevista. */}
          <Button asChild variant="outline" size="sm" className="h-10">
            <Link href={surveyResultsPath(survey.key)}>
              <BarChart3 className="h-4 w-4" aria-hidden />
              Resultados
            </Link>
          </Button>
        </div>
        <h1 className="mt-1 text-2xl font-display font-bold text-foreground sm:text-3xl">{survey.title}</h1>
        {survey.description && <p className="mt-1 text-sm text-muted-foreground">{survey.description}</p>}
      </div>

      {!survey.isOpen && (
        <p className="flex items-center gap-2 rounded-xl border border-border bg-muted p-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" aria-hidden />
          Pesquisa encerrada: dá para ver as perguntas, mas não grava resposta nova.
        </p>
      )}

      <SurveyFormFields
        survey={survey}
        draft={draft}
        questions={form.questions}
        gaps={gaps}
        showGaps={showGaps}
        disabled={form.isSaving}
        onToggle={form.toggle}
        onText={form.setText}
        onGender={form.setGender}
        onAgeRange={form.setAgeRange}
        onNotes={form.setNotes}
      />

      <Button
        type="button"
        variant="ghost"
        className="self-start text-muted-foreground"
        onClick={handleClear}
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        Limpar e começar de novo
      </Button>

      <SurveyRecentResponses
        items={form.recent}
        isLoading={form.isLoadingRecent}
        isDeleting={form.isDeleting}
        onDelete={form.deleteResponse}
      />

      {survey.isOpen && (
        <SurveySubmitBar
          todayResponses={survey.todayResponses}
          totalResponses={survey.totalResponses}
          gapCount={gapCount(gaps)}
          showGaps={showGaps}
          isSaving={form.isSaving}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
