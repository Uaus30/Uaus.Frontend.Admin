import { ChoiceChips, type ChoiceChipOption } from "./choice-chips";

/** Mesmo formato do `BuyerAnswers` do `@workspace/core`; zero = não marcado. */
type BuyerAnswersValue = {
  firstPurchase: boolean | null;
  gender: number;
  ageRange: number;
};

type BuyerAnswersFormProps = {
  value: BuyerAnswersValue;
  onChange: (value: BuyerAnswersValue) => void;
  genderOptions: ReadonlyArray<ChoiceChipOption<number>>;
  ageOptions: ReadonlyArray<ChoiceChipOption<number>>;
  /** Venda com cliente identificado: o perfil vem do cadastro, e não se marca aqui. */
  hasCustomer: boolean;
  /** O que falta para salvar. */
  problem?: string | null;
  disabled?: boolean;
};

const FIRST_PURCHASE_OPTIONS = [
  { value: 1, label: "Primeira compra" },
  { value: 0, label: "Já comprou aqui" },
];

/**
 * As perguntas do balcão sobre quem comprou, com o que foi respondido já marcado,
 * para corrigir o toque errado depois da venda finalizada (23/12/2026). Só
 * desenha: o admin e o PDV têm a mesma tela, e a regra é do `@workspace/core`.
 *
 * "Primeira compra" não desmarca: uma das duas é sempre verdade, e resposta
 * apagada sumiria da conta de clientes novos. O sexo e a idade desmarcam, porque
 * "não deu para ver" é resposta válida.
 */
export function BuyerAnswersForm({
  value,
  onChange,
  genderOptions,
  ageOptions,
  hasCustomer,
  problem = null,
  disabled = false,
}: BuyerAnswersFormProps) {
  const { firstPurchase, gender, ageRange } = value;

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">É sua primeira compra aqui?</p>
        <ChoiceChips
          label="É sua primeira compra aqui?"
          options={FIRST_PURCHASE_OPTIONS}
          value={firstPurchase === null ? null : Number(firstPurchase)}
          onChange={(next) => onChange({ ...value, firstPurchase: next === 1 })}
          allowDeselect={false}
        />
        {firstPurchase === null && (
          <p className="text-xs text-muted-foreground">Não foi respondida nesta venda.</p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Quem comprou?</p>
        {hasCustomer ? (
          <p className="text-xs text-muted-foreground">
            Venda com cliente identificado: o sexo e a idade vêm do cadastro dele.
          </p>
        ) : (
          <>
            <ChoiceChips
              label="Sexo"
              options={genderOptions}
              value={gender || null}
              onChange={(next) => onChange({ ...value, gender: next ?? 0 })}
            />
            <ChoiceChips
              label="Idade aparente"
              options={ageOptions}
              value={ageRange || null}
              onChange={(next) => onChange({ ...value, ageRange: next ?? 0 })}
            />
            {!gender && !ageRange && (
              <p className="text-xs text-muted-foreground">Não foi marcado nesta venda.</p>
            )}
          </>
        )}
      </div>

      {problem && (
        <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {problem}
        </p>
      )}
    </fieldset>
  );
}
