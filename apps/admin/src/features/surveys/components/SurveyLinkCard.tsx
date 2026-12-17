import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button, useToast } from "@workspace/ui";

/** O link da pesquisa do site, com o "Copiar" para colar no grupo de WhatsApp. */
export function SurveyLinkCard({ url, isOpen }: { url: string; isOpen: boolean }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Não deu para copiar",
        description: "Segure o dedo no endereço e copie por ali.",
        variant: "destructive",
      });
    }
  };

  return (
    <section
      aria-label="Link da pesquisa"
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm"
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Link da pesquisa</p>
        <p className="mt-1 break-all text-sm font-medium text-foreground">
          {url.replace(/^https?:\/\//, "")}
        </p>
        {!isOpen && (
          <p className="mt-1 text-sm text-muted-foreground">
            Pesquisa encerrada: quem abrir o link vê o aviso e não responde mais.
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => void copy()}>
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
        <Button asChild variant="outline" className="h-11 flex-1">
          <a href={url} target="_blank" rel="noreferrer">
            <ExternalLink className="h-4 w-4" aria-hidden />
            Abrir
          </a>
        </Button>
      </div>
    </section>
  );
}
