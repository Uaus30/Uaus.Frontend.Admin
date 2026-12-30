import { ClearableInput } from "@workspace/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui";
import { PROMOTION_TYPE_LABEL } from "@workspace/api-client-react";
import { Search } from "lucide-react";
import { TODOS_OS_TIPOS } from "../hooks/usePromotions";
import type { PromotionListFilter, PromotionTypeCode } from "../types";

/** As opções do filtro de situação, na ordem do select. */
const SITUACOES: { value: PromotionListFilter; label: string }[] = [
  { value: "vigentes", label: "No ar e programadas" },
  { value: "todas", label: "Todas as situações" },
];

interface PromotionsFiltersProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  typeFilter: PromotionTypeCode | null;
  onTypeFilterChange: (value: PromotionTypeCode | null) => void;
  situationFilter: PromotionListFilter;
  onSituationFilterChange: (value: PromotionListFilter) => void;
  tipos: readonly PromotionTypeCode[];
}

/**
 * Filtros da listagem.
 *
 * A situação abre em "No ar e programadas" (10/12/2026): a encerrada e a inativa
 * saem da vista, e "Todas as situações" as traz de volta — é assim que a
 * promoção do sábado passado é encontrada para ser repetida.
 */
export function PromotionsFilters({
  searchInput,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
  situationFilter,
  onSituationFilterChange,
  tipos,
}: PromotionsFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <ClearableInput
          value={searchInput}
          placeholder="Buscar pelo produto"
          className="pl-9"
          onChange={(event) => onSearchChange(event.target.value)}
          onClear={() => onSearchChange("")}
        />
      </div>

      <div className="w-full sm:w-52">
        <Select
          value={typeFilter == null ? TODOS_OS_TIPOS : String(typeFilter)}
          onValueChange={(valor) =>
            onTypeFilterChange(valor === TODOS_OS_TIPOS ? null : (Number(valor) as PromotionTypeCode))
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS_OS_TIPOS}>Todos os tipos</SelectItem>
            {tipos.map((tipo) => (
              <SelectItem key={tipo} value={String(tipo)}>
                {PROMOTION_TYPE_LABEL[tipo]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-full sm:w-56">
        <Select
          value={situationFilter}
          onValueChange={(valor) => onSituationFilterChange(valor as PromotionListFilter)}
        >
          <SelectTrigger aria-label="Situação">
            <SelectValue placeholder="Situação" />
          </SelectTrigger>
          <SelectContent>
            {SITUACOES.map((situacao) => (
              <SelectItem key={situacao.value} value={situacao.value}>
                {situacao.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
