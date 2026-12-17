import { Check } from "lucide-react";
import { cn } from "@workspace/ui";

interface SurveyOptionProps {
  label: string;
  selected: boolean;
  /** Múltipla escolha: marca quadrada, de "pode marcar mais de uma". */
  multiple: boolean;
  onSelect: () => void;
}

/** Uma opção como botão do tamanho do dedo. A marca tem forma e cor, não só cor. */
export function SurveyOption({ label, selected, multiple, onSelect }: SurveyOptionProps) {
  return (
    <button
      type="button"
      role={multiple ? "checkbox" : "radio"}
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left text-base font-semibold text-foreground transition-all duration-150 active:scale-[0.98]",
        "focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none",
        selected
          ? "border-primary bg-accent shadow-md shadow-primary/15"
          : "border-border hover:border-primary/50",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center border-2 transition-colors duration-150",
          multiple ? "rounded-md" : "rounded-full",
          selected ? "border-primary bg-primary text-white" : "border-muted-foreground/40",
        )}
      >
        {selected && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
      {label}
    </button>
  );
}
