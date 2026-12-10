import { ImageIcon, ScanBarcode, Search, X } from "lucide-react";
import {
  BarcodeScannerDialog,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  canUseCamera,
  type ScanFeedback,
} from "@workspace/ui";
import { buildPublicImageUrl } from "@workspace/api-client-react";
import type { StockCountDepartmentDto, StockCountGroupSummaryDto } from "../types";

/** "1 variação com saldo", "3 variações com saldo": o que há para contar, sem dizer quanto. */
function describeVariations(count: number): string {
  if (count <= 0) return "nada para contar";
  return `${count} ${count === 1 ? "variação" : "variações"} com saldo`;
}

/** O valor do "todos" no select — o Radix não aceita item com valor vazio. */
const ALL_DEPARTMENTS = "all";

interface StockCountToolbarProps {
  departments: StockCountDepartmentDto[];
  departmentId: number | null;
  onDepartmentChange: (value: number | null) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  searchResults: StockCountGroupSummaryDto[];
  isSearching: boolean;
  onPick: (groupId: number) => void;
  scannerOpen: boolean;
  onScannerOpenChange: (open: boolean) => void;
  onScan: (code: string) => Promise<ScanFeedback>;
}

/**
 * "Onde estou" e a busca. O departamento limita a fila ao corredor em que a
 * pessoa está; a busca e a câmera contam o produto que está na mão, fora da
 * ordem da fila.
 */
export function StockCountToolbar({
  departments,
  departmentId,
  onDepartmentChange,
  searchTerm,
  onSearchChange,
  searchResults,
  isSearching,
  onPick,
  scannerOpen,
  onScannerOpenChange,
  onScan,
}: StockCountToolbarProps) {
  // O escolhido some da lista quando fica sem pendentes; o select não pode ficar mudo.
  const escolhidoForaDaLista = departmentId !== null && !departments.some((d) => d.id === departmentId);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Select
          value={departmentId === null ? ALL_DEPARTMENTS : String(departmentId)}
          onValueChange={(value) => onDepartmentChange(value === ALL_DEPARTMENTS ? null : Number(value))}
        >
          <SelectTrigger className="h-11 min-w-0 flex-1 bg-background" aria-label="Onde estou">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DEPARTMENTS}>Todos os departamentos</SelectItem>
            {escolhidoForaDaLista && (
              <SelectItem value={String(departmentId)}>Departamento escolhido (em dia)</SelectItem>
            )}
            {departments.map((department) => (
              <SelectItem key={department.id} value={String(department.id)}>
                {department.name} · {department.pending}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canUseCamera() && (
          <Button
            type="button"
            variant="outline"
            className="h-11 w-11 shrink-0 p-0"
            aria-label="Ler o código de barras com a câmera"
            onClick={() => onScannerOpenChange(true)}
          >
            <ScanBarcode className="h-5 w-5" />
          </Button>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Contar outro produto: nome ou código"
          className="h-11 pl-9 pr-9"
          aria-label="Buscar produto para contar"
        />
        {isSearching ? (
          <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2" />
        ) : (
          searchTerm !== "" && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label="Limpar a busca"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {searchResults.length > 0 && (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
          {searchResults.map((result) => (
            <li key={result.productGroupId}>
              <button
                type="button"
                onClick={() => onPick(result.productGroupId)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/60"
              >
                {result.imageUrl ? (
                  <img
                    src={buildPublicImageUrl(result.imageUrl)}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-md border border-border/50 bg-white object-contain"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted/40">
                    <ImageIcon className="h-4 w-4 text-muted-foreground/50" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{result.name}</span>
                  {/* Sem o saldo: a contagem é às cegas também aqui (revisão de 10/12/2026). */}
                  <span className="block text-xs text-muted-foreground">
                    {describeVariations(result.variationsWithStock)} ·{" "}
                    {result.upToDate ? "em dia" : (result.reason ?? "sem saldo")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <BarcodeScannerDialog
        open={scannerOpen}
        onOpenChange={onScannerOpenChange}
        title="Contar pelo código"
        description="Aponte para o código de barras do produto. O cartão dele abre na hora."
        onDetected={onScan}
      />
    </div>
  );
}
