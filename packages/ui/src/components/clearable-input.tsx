import * as React from "react";

import { cn } from "../lib/utils";
import { Input } from "./input";
import { SearchClearButton } from "./search-clear-button";

export type ClearableInputProps = React.ComponentProps<"input"> & {
  /** Limpa o termo (e o que mais a tela zera junto, como a página). O foco volta sozinho. */
  onClear: () => void;
  /** Classes do invólucro: largura e margem vão aqui, não no `className` do campo. */
  containerClassName?: string;
};

/**
 * Campo de busca com um "x" à direita, que aparece quando há o que limpar.
 *
 * Trocar o termo pedia clicar no fim do texto e apagar tudo (pedido do dono,
 * 30/12/2026). Limpar já deixa o cursor no campo, para digitar o próximo.
 */
export const ClearableInput = React.forwardRef<HTMLInputElement, ClearableInputProps>(
  ({ onClear, containerClassName, className, value, disabled, readOnly, ...props }, ref) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    const clearable = value != null && value !== "" && !disabled && !readOnly;

    return (
      // Grade de uma célula, e não `relative`: as telas põem a lupa em `absolute`
      // ANTES do campo, e um invólucro posicionado seria pintado por cima dela
      // (o fundo do campo a escondia). O x vai na mesma célula, sem posicionar.
      <div className={cn("grid w-full grid-cols-1 items-center", containerClassName)}>
        <Input
          ref={inputRef}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          className={cn("col-start-1 row-start-1", className, clearable && "pr-9")}
          {...props}
        />
        {clearable && (
          <SearchClearButton
            className="col-start-1 row-start-1 mr-1 justify-self-end"
            onClick={() => {
              onClear();
              inputRef.current?.focus();
            }}
          />
        )}
      </div>
    );
  },
);
ClearableInput.displayName = "ClearableInput";
