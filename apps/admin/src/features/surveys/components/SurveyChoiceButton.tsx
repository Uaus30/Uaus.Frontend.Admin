import { Check } from "lucide-react";
import { cn } from "@workspace/ui";

interface SurveyChoiceButtonProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  /** `radio` na escolha única (bolinha), `checkbox` na múltipla (quadrado). */
  role: "radio" | "checkbox";
  className?: string;
}

/**
 * O botão de uma opção. Grande (48px de altura, texto de 16px) porque é tocado
 * com o polegar, em pé, com a outra mão segurando os cupons. O marcado ganha o
 * verde do campo preenchido — o mesmo do "Quem comprou?" do PDV — e o ✓, para
 * a cor nunca estar sozinha.
 */
export function SurveyChoiceButton({ label, selected, onClick, role, className }: SurveyChoiceButtonProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-base font-medium leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-100"
          : "border-border bg-background text-foreground active:bg-muted",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center border",
          role === "radio" ? "rounded-full" : "rounded",
          selected
            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500"
            : "border-muted-foreground/50",
        )}
      >
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span className="min-w-0">{label}</span>
    </button>
  );
}
