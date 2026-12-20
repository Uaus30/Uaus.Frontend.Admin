import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";
import { monthValue, sameMonth, type MonthKey } from "../heatmap-months";
import { monthLabel } from "../utils";

type HeatMonthPickerProps = {
  /** Meses oferecidos, do mais recente (o corrente) ao mais antigo. */
  options: MonthKey[];
  selected: MonthKey | null;
  onSelect: (key: MonthKey) => void;
};

function labelOf(key: MonthKey): string {
  return monthLabel(new Date(key.year, key.month - 1, 1));
}

/**
 * HeatMonthPicker
 *
 * Escolhe o mês do gráfico: setas para o mês anterior e o seguinte e uma lista com
 * todos os meses desde a primeira venda. O corrente é o padrão, e é o único que
 * não precisa de requisição extra.
 */
export function HeatMonthPicker({ options, selected, onSelect }: HeatMonthPickerProps) {
  if (!selected || options.length === 0) return null;

  const index = options.findIndex((option) => sameMonth(option, selected));
  const older = index >= 0 ? options[index + 1] : undefined;
  const newer = index > 0 ? options[index - 1] : undefined;

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8"
        aria-label="Mês anterior"
        disabled={!older}
        onClick={() => older && onSelect(older)}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Select
        value={monthValue(selected)}
        onValueChange={(value) => {
          const next = options.find((option) => monthValue(option) === value);
          if (next) onSelect(next);
        }}
      >
        <SelectTrigger className="h-8 w-[150px] text-xs" aria-label="Mês do gráfico">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={monthValue(option)} value={monthValue(option)}>
              {labelOf(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-8 w-8"
        aria-label="Mês seguinte"
        disabled={!newer}
        onClick={() => newer && onSelect(newer)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
