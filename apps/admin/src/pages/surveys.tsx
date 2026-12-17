import { RefreshCw } from "lucide-react";
import { Button, Skeleton, usePageTitle } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { useSurveys } from "@/features/surveys/hooks/useSurveys";
import { SurveyListCard } from "@/features/surveys/components/SurveyListCard";

/**
 * Marketing › Pesquisas (10/12/2026): as pesquisas que dá para fazer pelo
 * celular, cada uma levando ao formulário. Regras em
 * `features/surveys/README.md`.
 */
export default function SurveysPage() {
  usePageTitle("Pesquisas");
  const { surveys, isLoading, isError, error, reload } = useSurveys();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground sm:text-3xl">Pesquisas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          As de rua abrem o formulário para entrevistar; as online abrem o link e os resultados.
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : isError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <p>Não foi possível carregar as pesquisas. {describeApiError(error)}</p>
          <Button type="button" variant="outline" className="mt-3" onClick={reload}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Tentar de novo
          </Button>
        </div>
      ) : surveys.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma pesquisa cadastrada.</p>
      ) : (
        surveys.map((survey) => <SurveyListCard key={survey.key} survey={survey} />)
      )}
    </div>
  );
}
