import * as React from "react";
import { X } from "lucide-react";

import { cn } from "../lib/utils";

/**
 * O "x" de limpar um campo de busca, dos campos com lista ou sem.
 *
 * O `preventDefault` no `mousedown` mantém o foco (e o teclado do celular) no
 * campo. O Enter para aqui: dentro de um `Command`, ele subiria até a lista e
 * escolheria um item em vez de limpar.
 */
export function SearchClearButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label="Limpar busca"
      title="Limpar busca"
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.stopPropagation();
      }}
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
      {...props}
    >
      <X className="h-4 w-4" />
    </button>
  );
}
