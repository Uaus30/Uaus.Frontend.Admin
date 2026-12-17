import { ChevronRight, ClipboardList, Globe } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@workspace/ui";
import { surveyFormPath, surveyResultsPath } from "../surveys-route";
import type { SurveySummaryDto } from "../types";

/**
 * Uma pesquisa na lista: o cartão inteiro é o alvo de toque e leva ao
 * formulário. Encerrada continua na lista (as respostas existem), com o selo
 * cinza — o formulário abre, mas não grava.
 *
 * A pesquisa do site (17/12/2026) não tem formulário aqui: quem responde é a
 * pessoa, e o cartão leva direto aos resultados.
 */
export function SurveyListCard({ survey }: { survey: SurveySummaryDto }) {
  const Icon = survey.isPublic ? Globe : ClipboardList;
  return (
    <Link
      href={survey.isPublic ? surveyResultsPath(survey.key) : surveyFormPath(survey.key)}
      className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors active:bg-muted hover:bg-muted/50"
    >
      <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-semibold text-foreground">{survey.title}</p>
          {survey.isPublic && <Badge variant="outline">Online</Badge>}
          {!survey.isOpen && <Badge variant="secondary">Encerrada</Badge>}
        </div>
        {survey.description && <p className="text-sm text-muted-foreground">{survey.description}</p>}
        <p className="mt-1 text-sm text-foreground">
          <span className="font-semibold">{survey.todayResponses}</span> hoje ·{" "}
          <span className="font-semibold">{survey.totalResponses}</span> no total
        </p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
