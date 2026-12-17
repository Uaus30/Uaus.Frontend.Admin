import { CalendarX, RefreshCw } from "lucide-react";
import { useParams } from "wouter";
import { Spinner, usePageTitle } from "@workspace/ui";
import { SurveyForm } from "@/features/survey/components/SurveyForm";
import { SurveyFrame } from "@/features/survey/components/SurveyFrame";
import { SurveyMessage } from "@/features/survey/components/SurveyMessage";
import { useDeviceSurvey } from "@/features/survey/hooks/useDeviceSurvey";

/**
 * A pesquisa da loja (`/pesquisa`), aberta pelo link do grupo de WhatsApp
 * (17/12/2026), ou a da chave no endereço (`/pesquisa/uaus-mais`). Cada endereço
 * mostra e muda só a própria pesquisa. Regras em `features/survey/README.md`.
 */
export default function SurveyPage() {
  usePageTitle("Pesquisa | Uaus! Máximo 30");
  const { key } = useParams<{ key?: string }>();
  const page = useDeviceSurvey(key);

  if (page.isLoading) {
    return (
      <SurveyFrame>
        <div className="flex flex-1 items-center justify-center">
          <Spinner className="size-8 text-primary" />
        </div>
      </SurveyFrame>
    );
  }

  if (page.isError) {
    return (
      <SurveyFrame>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Não conseguimos abrir a pesquisa</h1>
          <p className="text-muted-foreground">Confira a internet e tente de novo.</p>
          <button
            type="button"
            onClick={page.reload}
            className="flex min-h-14 items-center gap-2 rounded-2xl bg-primary px-7 text-lg font-bold text-white transition-colors hover:bg-primary-strong focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
          >
            <RefreshCw className="h-5 w-5" aria-hidden />
            Tentar de novo
          </button>
        </div>
      </SurveyFrame>
    );
  }

  if (!page.survey?.isOpen) {
    return (
      <SurveyFrame>
        <SurveyMessage
          icon={CalendarX}
          title={page.survey ? "A pesquisa já foi encerrada" : "Nenhuma pesquisa no momento"}
          followUp={page.survey?.followUp}
        >
          <p>
            {page.saved
              ? "Obrigado por ter participado! Suas respostas estão guardadas."
              : "Obrigado pelo interesse! Aproveite para ver o que tem na loja."}
          </p>
        </SurveyMessage>
      </SurveyFrame>
    );
  }

  return (
    <SurveyForm
      key={page.survey.key}
      survey={page.survey}
      saved={page.saved}
      source={page.source}
      token={page.token}
    />
  );
}
