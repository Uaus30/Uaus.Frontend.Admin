import { ArrowLeft, RefreshCw } from "lucide-react";
import { useParams } from "wouter";
import { Button, Skeleton, usePageTitle } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { BackLink } from "@/components/back-link";
import { useSurveyResults } from "@/features/surveys/hooks/useSurveyResults";
import { describePeriod } from "@/features/surveys/lib/survey-results";
import { surveySiteUrl } from "@/features/surveys/lib/survey-link";
import { SURVEYS_PATH, surveyFormPath, surveyResponseEditPath } from "@/features/surveys/surveys-route";
import { SurveyLastResponseCard } from "@/features/surveys/components/SurveyLastResponseCard";
import { SurveyLinkCard } from "@/features/surveys/components/SurveyLinkCard";
import { SurveyRecentResponses } from "@/features/surveys/components/SurveyRecentResponses";
import { SurveyProfileResult } from "@/features/surveys/components/SurveyProfileResult";
import { SurveyQuestionResult } from "@/features/surveys/components/SurveyQuestionResult";

/** Um número grande com o rótulo embaixo. */
function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
      <p className="text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

/**
 * Os resultados de uma pesquisa (11/12/2026), abertos pelo botão "Resultados"
 * do formulário: os totais, a última entrevista com o "Editar" e um cartão por
 * pergunta, na ordem da pesquisa. Os gráficos são fixos por pergunta, a pedido
 * do dono. Na pesquisa do site (17/12/2026), o link para mandar no grupo entra
 * no lugar do "Editar", e as últimas respostas ganham a exclusão. Regras em
 * `features/surveys/README.md`.
 */
export default function SurveyResultsPage() {
  const { key = "" } = useParams<{ key: string }>();
  const page = useSurveyResults(key);
  const { results } = page;
  usePageTitle(results ? `Resultados · ${results.title}` : "Resultados");

  const back = (
    <BackLink
      href={results?.isPublic ? SURVEYS_PATH : surveyFormPath(key)}
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {results?.isPublic ? "Pesquisas" : "Formulário"}
    </BackLink>
  );

  if (page.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!results) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
        {back}
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          Não foi possível carregar os resultados. {describeApiError(page.loadError)}
        </p>
        <Button type="button" variant="outline" className="self-start" onClick={page.reload}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Tentar de novo
        </Button>
      </div>
    );
  }

  const period = describePeriod(results);
  const siteUrl = results.sitePath ? surveySiteUrl(results.sitePath) : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div>
        {back}
        <h1 className="mt-1 text-2xl font-display font-bold text-foreground sm:text-3xl">Resultados</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {results.title}
          {period && ` · ${period}`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatTile
          label={results.isPublic ? "respostas" : "entrevistas"}
          value={String(results.totalResponses)}
        />
        <StatTile label="hoje" value={String(results.todayResponses)} />
      </div>

      {siteUrl && <SurveyLinkCard url={siteUrl} isOpen={results.isOpen} />}

      {!results.isPublic && (
        <SurveyLastResponseCard
          response={page.last}
          editHref={page.last && results.isOpen ? surveyResponseEditPath(key, page.last.id) : null}
        />
      )}

      {results.totalResponses === 0 ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          {results.isPublic ? "Ninguém respondeu ainda." : "Nenhuma entrevista gravada ainda."} Os gráficos
          aparecem aqui a partir da primeira.
        </p>
      ) : (
        <>
          {results.questions.map((question, index) => (
            <SurveyQuestionResult key={question.key} number={index + 1} question={question} />
          ))}
          <SurveyProfileResult results={results} />
          <SurveyRecentResponses
            items={page.recent}
            isLoading={page.isLoadingLast}
            isDeleting={page.isDeleting}
            onDelete={page.deleteResponse}
          />
        </>
      )}
    </div>
  );
}
