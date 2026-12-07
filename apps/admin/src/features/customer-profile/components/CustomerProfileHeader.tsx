import { cn } from "@workspace/ui";
import type { CustomerProfilePreset } from "../types";

const PRESETS: { value: CustomerProfilePreset; label: string }[] = [
  { value: "this-month", label: "Este mês" },
  { value: "last-month", label: "Mês passado" },
  { value: "30-days", label: "30 dias" },
  { value: "90-days", label: "90 dias" },
];

/** O título, o que o relatório responde e os atalhos de período. */
export function CustomerProfileHeader({
  preset,
  onPresetChange,
}: {
  preset: CustomerProfilePreset;
  onPresetChange: (preset: CustomerProfilePreset) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-foreground">Perfil dos clientes</h1>
        <p className="text-sm text-muted-foreground">
          Quem compra na loja: os clientes novos, o perfil anotado no caixa ao lado do cadastrado, quem anota
          e os vales de volta. Conta vendas, não pessoas; venda cancelada não entra.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Período do relatório">
        {PRESETS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={preset === option.value}
            onClick={() => onPresetChange(option.value)}
            className={cn(
              "h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors",
              preset === option.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
