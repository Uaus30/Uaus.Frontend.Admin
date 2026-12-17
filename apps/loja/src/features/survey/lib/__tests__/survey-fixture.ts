import type { PublicSurveyDto } from "@workspace/api-client-react";

const option = (key: string, label: string, allowsText = false) => ({ key, label, allowsText });

/** A pesquisa do grupo reduzida ao que exercita a ramificação, no formato da API (tipo por nome). */
export const groupSurvey: PublicSurveyDto = {
  key: "grupo-whatsapp-2026",
  isOpen: true,
  questions: [
    {
      key: "purchase_frequency",
      label: "Com que frequência você compra na Máximo 30?",
      type: "SingleChoice",
      required: true,
      options: [option("monthly", "Uma vez por mês"), option("never", "Nunca fui na loja")],
    },
    {
      key: "visit_reason",
      label: "O que mais te leva até a loja?",
      type: "SingleChoice",
      required: true,
      options: [option("novelty", "Ver as novidades"), option("other", "Outro motivo", true)],
      showIf: { questionKey: "purchase_frequency", optionKeys: ["monthly"] },
    },
    {
      key: "why_not_yet",
      label: "O que falta para a sua primeira visita?",
      type: "SingleChoice",
      required: true,
      options: [option("no_time", "Falta tempo"), option("no_need", "Ainda não precisei de nada")],
      showIf: { questionKey: "purchase_frequency", optionKeys: ["never"] },
    },
    {
      key: "improvement",
      label: "Se você pudesse mudar uma coisa na loja, o que seria?",
      type: "Text",
      required: false,
      options: [],
      showIf: { questionKey: "purchase_frequency", optionKeys: ["monthly"] },
    },
    {
      key: "gender",
      label: "Para terminar: você é...",
      type: "SingleChoice",
      required: false,
      options: [option("female", "Mulher"), option("male", "Homem")],
    },
  ],
};
