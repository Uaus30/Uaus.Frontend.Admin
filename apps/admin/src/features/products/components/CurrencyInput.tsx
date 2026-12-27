import React, { useState, useEffect } from "react";
import { Input } from "@workspace/ui";
import { evaluateAmountFormula, formatCurrency, isAmountFormula, parseAmount } from "@workspace/core";
import { sanitizeAmountText } from "@/lib/amount-text";

type CurrencyInputProps = {
  /** Optional element ID for reference / focus management */
  id?: string;
  /** Numeric price value (e.g., 12.34) */
  value: number;
  /** Callback triggered on blur with the updated numeric value */
  onChange: (val: number) => void;
  /** Styling classnames to pass down to the UI input */
  className?: string;
  /**
   * Bloqueia a edição sem esconder o valor.
   *
   * Fora de foco o campo já é `readOnly` para exibir a moeda formatada — o que
   * esta marca faz é impedir a ENTRADA no modo de edição, que é o que a compra
   * lançada precisa: o valor continua legível, e o clique não abre o campo.
   */
  readOnly?: boolean;
  /**
   * Libera a conta no próprio campo: digitando "=17,99*2" o valor vira 35,98 ao
   * sair. Ver `evaluateAmountFormula` no `@workspace/core`.
   *
   * É opção, e não o padrão, porque relaxa o filtro de digitação: o campo passa
   * a aceitar operadores e parênteses. Onde a fórmula não faz sentido, o campo
   * só aceita dígito, ponto e vírgula, e não há como digitar algo que ele não
   * entenda.
   */
  allowFormula?: boolean;
  /**
   * O valor A CADA TECLA, para quem precisa acompanhar a digitação — a margem
   * abaixo do preço de venda. O `onChange` continua só no blur; aqui chega o
   * que ele entregaria se o campo perdesse o foco agora, e `null` quando a
   * edição termina (o valor final vem pelo `onChange`, no mesmo evento).
   */
  onDraftChange?: (value: number | null) => void;
};

/**
 * O que o campo aceita enquanto se digita.
 *
 * Sem fórmula, dígito, ponto e vírgula (ver `sanitizeAmountText`). Com fórmula,
 * entram os operadores e os parênteses; o `=` inicial é o que distingue conta de
 * valor.
 */
function sanitizeInput(raw: string, allowFormula: boolean): string {
  if (allowFormula && isAmountFormula(raw)) return raw.replace(/[^\d.,+\-*/()=\s]/g, "");

  return sanitizeAmountText(raw);
}

/**
 * O número que o campo entrega ao perder o foco, a partir do que está digitado:
 * "1.500" é mil e quinhentos e "10.50" é dez e cinquenta, como no resto do
 * sistema. Sem arredondar: custo por unidade tem três casas.
 *
 * `null` só para a conta que não fecha — e aí o campo volta ao valor anterior
 * em vez de zerar (ver o `onBlur`).
 */
function parseTyped(raw: string, allowFormula: boolean): number | null {
  if (allowFormula && isAmountFormula(raw)) return evaluateAmountFormula(raw);

  const typed = parseAmount(raw);
  return Number.isNaN(typed) ? 0 : typed;
}

/**
 * CurrencyInput
 *
 * A controlled input component specialized in formatting numbers as Brazilian Real currency (R$).
 * - On focus, it shows a user-friendly editable numeric string with comma decimals (e.g. "12,34").
 * - On blur, it parses the string back to a float number and calls onChange.
 * - Out of focus, it displays a read-only nicely formatted currency string (e.g. "R$ 12,34").
 */
export function CurrencyInput({
  id,
  value,
  onChange,
  className,
  readOnly,
  allowFormula = false,
  onDraftChange,
}: CurrencyInputProps) {
  const [focused, setFocused] = useState(false);
  const [localValue, setLocalValue] = useState(value.toString().replace(".", ","));

  useEffect(() => {
    if (!focused) {
      setLocalValue(value.toString().replace(".", ","));
    }
  }, [value, focused]);

  if (!focused || readOnly) {
    return (
      <Input
        id={id}
        type="text"
        value={formatCurrency(value)}
        onFocus={() => {
          if (readOnly) return;
          setFocused(true);
          if (value === 0) setLocalValue("");
        }}
        readOnly
        className={className}
      />
    );
  }

  return (
    <Input
      id={id}
      autoFocus
      type="text"
      inputMode="decimal"
      value={localValue}
      onChange={(e) => {
        const next = sanitizeInput(e.target.value, allowFormula);
        setLocalValue(next);
        // Conta pela metade ("=17,99*") ainda não tem valor: vale o anterior,
        // que é o que o campo guardaria se perdesse o foco agora.
        onDraftChange?.(parseTyped(next, allowFormula) ?? value);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;

        if (!allowFormula || !isAmountFormula(localValue)) {
          // Num <form>, o Enter envia sem tirar o foco do campo, e o `onChange` só
          // saía no blur: a entrada de estoque digitada com Enter gravava o preço
          // ANTERIOR (varredura de 26/12/2026). O envio segue logo depois desta
          // tecla, já com o valor entregue aqui.
          onChange(parseTyped(localValue, allowFormula) ?? value);
          return;
        }

        // A conta só é resolvida no blur. Sair do campo mostra o resultado e deixa
        // o segundo Enter enviar o que se vê.
        event.preventDefault();
        event.currentTarget.blur();
      }}
      onBlur={() => {
        setFocused(false);
        onDraftChange?.(null);

        // Conta que não fecha não zera o campo: o valor anterior volta (o
        // efeito acima reescreve `localValue` a partir de `value`). Zerar
        // apagaria em silêncio um total que já estava certo.
        const result = parseTyped(localValue, allowFormula);
        if (result !== null) onChange(result);
      }}
      className={`${className} [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
    />
  );
}
