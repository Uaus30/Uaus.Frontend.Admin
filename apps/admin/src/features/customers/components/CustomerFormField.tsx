import type { ReactNode } from "react";
import { cn } from "@workspace/ui";

/** Rótulo, campo, dica e erro, sempre na mesma ordem: é o que alinha as duas colunas. */
export function CustomerFormField({
  label,
  hint,
  error,
  wide,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  /** Ocupa as duas colunas. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", wide && "sm:col-span-2")}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
