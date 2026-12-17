import type { SurveyDto } from "@workspace/api-client-react";

/**
 * A pesquisa do Natal no formato em que a API a devolve (tipo por NOME, como o
 * `JsonStringEnumConverter` manda, e `hint`/`showIf` omitidos quando nulos).
 * Reduzida às perguntas que exercitam a ramificação.
 */
export const natalSurvey: SurveyDto = {
  key: "natal-2026",
  title: "Entrega do cupom de Natal",
  description: "Cupom NATAL2026 de R$ 5 na rua · dezembro de 2026",
  isOpen: true,
  isPublic: false,
  collectsObservedProfile: true,
  totalResponses: 11,
  todayResponses: 4,
  questions: [
    {
      key: "bought_before",
      label: "Você já comprou alguma vez na Máximo 30?",
      type: "SingleChoice",
      required: true,
      inherited: false,
      options: [
        { key: "many_times", label: "Sim, várias vezes", allowsText: false },
        { key: "once_or_twice", label: "Sim, uma ou duas vezes", allowsText: false },
        { key: "never", label: "Nunca entrei na loja", allowsText: false },
      ],
    },
    {
      key: "knows_store",
      label: "Você conhece a loja? Sabe onde ela fica?",
      type: "SingleChoice",
      required: true,
      inherited: false,
      options: [
        { key: "knows_location", label: "Conheço e sei onde fica", allowsText: false },
        {
          key: "heard_only",
          label: "Já ouvi falar, mas não sei onde fica",
          allowsText: false,
          hint: "Explique: Rua Paranaguá, 663, pertinho do Correios.",
        },
        { key: "never_heard", label: "Nunca ouvi falar", allowsText: false, hint: "Explique onde fica." },
      ],
      showIf: { questionKey: "bought_before", optionKeys: ["never"] },
    },
    {
      key: "why_not_yet",
      label: "E por que ainda não passou lá?",
      type: "SingleChoice",
      required: true,
      inherited: false,
      options: [
        { key: "no_need", label: "Não precisei de nada", allowsText: false },
        { key: "other", label: "Outro motivo", allowsText: true },
      ],
      showIf: { questionKey: "knows_store", optionKeys: ["knows_location"] },
    },
    {
      key: "wanted_products",
      label: "Numa loja com quase tudo até R$ 30, o que você gostaria de encontrar?",
      hint: "Deixe a pessoa falar primeiro.",
      type: "MultipleChoice",
      required: true,
      inherited: false,
      options: [
        { key: "toys", label: "Brinquedos", allowsText: false },
        { key: "gifts", label: "Presentes", allowsText: false },
        { key: "other", label: "Outro", allowsText: true },
      ],
    },
    {
      key: "finds_what_wants",
      label: "E a variedade? Você costuma achar o que procura?",
      type: "SingleChoice",
      required: true,
      inherited: false,
      options: [
        { key: "usually", label: "Sim, quase sempre", allowsText: false },
        { key: "rarely", label: "Quase nunca", allowsText: false },
      ],
      showIf: { questionKey: "bought_before", optionKeys: ["many_times", "once_or_twice"] },
    },
    {
      key: "comment",
      label: "Quer dizer mais alguma coisa?",
      type: "Text",
      required: false,
      inherited: false,
      options: [],
    },
  ],
};
