import { ImageIcon, Lightbulb, X } from "lucide-react";
import { Button } from "@workspace/ui";
import { buildPublicImageUrl } from "@workspace/api-client-react";

interface IncludedProductNoticeProps {
  name: string;
  /** A capa, como a API manda. Ausente enquanto o servidor não respondeu. */
  imageUrl?: string;
  /** "banner" ou "catálogo". */
  noun: string;
  /** Por que a peça não pode sair com ele, ou `null`. */
  blocker: string | null;
  isGenerating: boolean;
  onRemove: () => void;
}

/** O produto que veio da "Sugestão inteligente" e vai garantido na peça. */
export function IncludedProductNotice({
  name,
  imageUrl,
  noun,
  blocker,
  isGenerating,
  onRemove,
}: IncludedProductNoticeProps) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3">
      {imageUrl ? (
        <img
          src={buildPublicImageUrl(imageUrl)}
          alt=""
          className="h-12 w-12 shrink-0 rounded-lg border border-border/50 object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted/50">
          <ImageIcon className="h-4 w-4 text-muted-foreground/50" />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
          <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Sugestão inteligente
        </p>
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        {blocker ? (
          <p role="alert" className="text-xs text-destructive">
            {blocker} Para gerar sem ele, tire o produto no “x”.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Vai no {noun}, em primeiro lugar. Os outros são sorteados.
          </p>
        )}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-10 w-10 shrink-0 text-muted-foreground hover:text-foreground"
        title="Tirar o produto"
        aria-label={`Tirar ${name}`}
        disabled={isGenerating}
        onClick={onRemove}
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
