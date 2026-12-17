import { Heart } from "lucide-react";
import type { PublicSurveyDto, PublicSurveyResponseDto } from "@workspace/api-client-react";
import { useSurveyWizard } from "../hooks/useSurveyWizard";
import { SurveyActions } from "./SurveyActions";
import { SurveyFrame } from "./SurveyFrame";
import { SurveyMessage, SurveyThanks } from "./SurveyMessage";
import { SurveyNotice } from "./SurveyNotice";
import { SurveyStep } from "./SurveyStep";

interface SurveyFormProps {
  survey: PublicSurveyDto;
  saved: PublicSurveyResponseDto | null;
  source: PublicSurveyResponseDto | null;
  token: string | null;
}

/**
 * A pesquisa aberta: as perguntas, o "você já respondeu" de quem volta ao link e
 * o agradecimento. Só monta com a pesquisa e a resposta anterior na mão, porque
 * o rascunho nasce delas.
 */
export function SurveyForm({ survey, saved, source, token }: SurveyFormProps) {
  const wizard = useSurveyWizard({ survey, saved, source, token });

  if (wizard.stage === "done") {
    return (
      <SurveyFrame progress={1}>
        <SurveyThanks isUpdate={wizard.isUpdate} onEdit={wizard.edit} followUp={survey.followUp} />
      </SurveyFrame>
    );
  }

  if (wizard.stage === "answered") {
    return (
      <SurveyFrame>
        <SurveyMessage
          icon={Heart}
          title="Você já respondeu. Obrigado!"
          onEdit={wizard.edit}
          followUp={survey.followUp}
        >
          <p>
            Mudou de ideia ou lembrou de algo? Dá para mudar suas respostas enquanto a pesquisa estiver
            aberta.
          </p>
        </SurveyMessage>
      </SurveyFrame>
    );
  }

  return (
    <SurveyFrame progress={wizard.progress}>
      {wizard.notice ? (
        <SurveyNotice>{wizard.notice}</SurveyNotice>
      ) : (
        <SurveyStep {...wizard} intro={survey.intro} />
      )}
      <SurveyActions {...wizard} />
    </SurveyFrame>
  );
}
