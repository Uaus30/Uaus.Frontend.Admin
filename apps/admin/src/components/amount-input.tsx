import * as React from "react";
import { Input } from "@workspace/ui";
import { sanitizeAmountText } from "@/lib/amount-text";

type AmountInputProps = Omit<React.ComponentProps<typeof Input>, "type" | "inputMode">;

/**
 * Campo de valor em reais dos formulários — de TEXTO, e não `type="number"`.
 *
 * No campo numérico do navegador o ponto é sempre decimal: "1.500", do jeito que
 * o sistema mostra o valor em todo lugar, chegava como 1,5, e o aporte de mil e
 * quinhentos seria gravado como R$ 1,50 sem aviso (varredura de 26/12/2026). O
 * texto é lido no hook por `parseAmountOrNull` e preenchido por
 * `formatAmountInput`, os dois do core.
 *
 * O filtro de letras faz o que o campo numérico já fazia: sem ele, "12abc"
 * viraria R$ 12,00.
 */
export const AmountInput = React.forwardRef<HTMLInputElement, AmountInputProps>(
  ({ onChange, placeholder = "0,00", ...props }, ref) => (
    <Input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      onChange={(event) => {
        // Só reescreve quando algo saiu: atribuir de novo o mesmo texto levaria o
        // cursor para o fim em navegador antigo.
        const text = sanitizeAmountText(event.target.value);
        if (text !== event.target.value) event.target.value = text;
        onChange?.(event);
      }}
    />
  ),
);
AmountInput.displayName = "AmountInput";
