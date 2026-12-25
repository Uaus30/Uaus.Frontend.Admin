import { Lightbulb } from "lucide-react";
import { cn } from "@workspace/ui";

/**
 * A lâmpada ao lado de "Sugestão inteligente". Recolhida, pulsa em brilho e tamanho para
 * o olho achar a linha (pedido do dono, 25/12/2026); aberta, fica quieta: quem chama a
 * atenção é a sugestão.
 */
export function StoreTipLamp({ isPulsing }: { isPulsing: boolean }) {
  return (
    <span aria-hidden="true" className="relative isolate inline-flex shrink-0">
      <span
        className={cn(
          "absolute -inset-2 -z-10 rounded-full bg-yellow-100 opacity-60 blur-md",
          isPulsing && "animate-tip-lamp-glow",
        )}
      />
      <Lightbulb className={cn("h-6 w-6 fill-yellow-200", isPulsing && "animate-tip-lamp")} />
    </span>
  );
}
