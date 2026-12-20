interface OutOfStockWatermarkProps {
  /** `lg` na foto do detalhe, `md` no card. */
  size?: "md" | "lg";
}

/**
 * Marca d'água "Sem estoque" sobre a foto (19/12/2026).
 *
 * O produto zerado continua no site, no fim da lista: sumir com ele derrubaria o
 * link que a loja já mandou no WhatsApp. O texto é da tela, e não da imagem — o
 * leitor de tela lê, e ninguém precisa gerar foto marcada.
 *
 * Quem usa precisa ser `relative`. Não recebe clique: o card inteiro é um link e
 * a foto do detalhe abre a ampliação.
 */
export function OutOfStockWatermark({ size = "md" }: OutOfStockWatermarkProps) {
  return (
    <span
      data-testid="out-of-stock-watermark"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
    >
      <span
        className={`-rotate-12 rounded-lg border-2 border-neutral-600/70 bg-white/70 font-black tracking-widest whitespace-nowrap text-neutral-700 uppercase ${
          size === "lg" ? "px-6 py-2 text-2xl sm:text-3xl" : "px-2.5 py-1 text-xs sm:px-3 sm:text-base"
        }`}
      >
        Sem estoque
      </span>
    </span>
  );
}
