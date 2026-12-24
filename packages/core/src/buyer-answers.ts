/**
 * As respostas sobre quem comprou, que o balcão anota na venda: "é sua primeira
 * compra aqui?" e "Quem comprou?" (sexo e idade aparente, marcados de olho).
 *
 * A correção depois da venda finalizada (pedido do dono, 23/12/2026) existe no
 * admin e no PDV; a regra do que pode ser salvo é uma só e mora aqui.
 */
export type BuyerAnswers = {
  /** Nulo = ninguém respondeu: venda do admin ou anterior à pergunta existir. */
  firstPurchase: boolean | null;
  /** Código do enum `CustomerGender`; zero = não marcado. */
  gender: number;
  /** Código do enum `ObservedAgeRange`; zero = não marcado. */
  ageRange: number;
};

/** Só o que mudou. O servidor mantém o campo que não vai no corpo. */
export type BuyerAnswersChanges = {
  firstPurchase?: boolean;
  observedGender?: number;
  observedAgeRange?: number;
};

/**
 * O que mandar ao servidor, ou `null` quando nada mudou.
 *
 * O sexo e a idade vão sempre juntos: o servidor recusa o par pela metade. Com
 * cliente identificado o perfil nunca vai — ele vem do cadastro, e uma marca que
 * tenha sobrado na venda não pode barrar a correção da primeira compra.
 */
export function buyerAnswersChanges(
  recorded: BuyerAnswers,
  draft: BuyerAnswers,
  hasCustomer: boolean,
): BuyerAnswersChanges | null {
  const changes: BuyerAnswersChanges = {};

  if (draft.firstPurchase !== null && draft.firstPurchase !== recorded.firstPurchase)
    changes.firstPurchase = draft.firstPurchase;

  if (!hasCustomer && (draft.gender !== recorded.gender || draft.ageRange !== recorded.ageRange)) {
    changes.observedGender = draft.gender;
    changes.observedAgeRange = draft.ageRange;
  }

  return Object.keys(changes).length > 0 ? changes : null;
}

/** O que falta para salvar, pronto para a tela; `null` quando pode. */
export function buyerAnswersProblem(changes: BuyerAnswersChanges | null): string | null {
  if (!changes) return null;
  return Boolean(changes.observedGender) === Boolean(changes.observedAgeRange)
    ? null
    : "Marque o sexo e a idade, ou deixe os dois em branco.";
}
