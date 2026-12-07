import { RefreshCw } from "lucide-react";
import { Button } from "@workspace/ui";

/**
 * A consulta falhou: diz e oferece tentar de novo. Sem isto, a tela ficaria no
 * "carregando" para sempre — inclusive no intervalo em que o admin já está no
 * ar e a API do relatório ainda não.
 */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="my-10 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 p-6 text-center text-sm text-muted-foreground"
    >
      <span>Não foi possível carregar o relatório. Confira a internet e tente de novo.</span>
      <Button variant="outline" size="sm" className="gap-2" onClick={onRetry}>
        <RefreshCw className="h-4 w-4" /> Tentar de novo
      </Button>
    </div>
  );
}
