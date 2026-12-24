/** Os raios em volta da lâmpada: ângulo, em graus, a partir do topo. */
const RAYS = [-100, -65, -32, 0, 32, 65, 100];

/**
 * A lâmpada sorridente da caixa de ideias (pedido do dono, 23/12/2026: "animada e
 * feliz"). Flutua, pisca os olhos e acende os raios — só `transform` e `opacity`, que
 * o celular anima sem redesenhar a tela. As animações moram no `index.css`
 * (`tip-*`) e param para quem pediu menos movimento.
 *
 * É desenho puro: quem dá nome e clique é o botão em volta.
 */
export function StoreTipMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 132" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="tip-bulb-glass" cx="0.38" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#fffbeb" />
          <stop offset="0.45" stopColor="#fde047" />
          <stop offset="1" stopColor="#facc15" />
        </radialGradient>
      </defs>

      <g className="animate-tip-rays" stroke="#fffbeb" strokeWidth="5" strokeLinecap="round">
        {RAYS.map((angle) => (
          <line key={angle} x1="60" y1="5" x2="60" y2="14" transform={`rotate(${angle} 60 60)`} />
        ))}
      </g>

      <g className="animate-tip-float">
        <path
          d="M60 22c-20.5 0-36 15.5-36 35 0 13 6.5 21.5 13 28.5 3.5 3.8 5.5 7.5 6 11.5h34c.5-4 2.5-7.7 6-11.5 6.5-7 13-15.5 13-28.5 0-19.5-15.5-35-36-35z"
          fill="url(#tip-bulb-glass)"
          stroke="#7c2d12"
          strokeWidth="3.5"
        />
        <path
          d="M36 50c1.5-7 6-12 12.5-14.5"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
        />

        <g className="animate-tip-blink" fill="#431407">
          <ellipse cx="48" cy="59" rx="4" ry="5.5" />
          <ellipse cx="72" cy="59" rx="4" ry="5.5" />
        </g>
        <path
          d="M48 70c3 7.5 21 7.5 24 0z"
          fill="#9a3412"
          stroke="#431407"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="39.5" cy="68" r="4.5" fill="#fb923c" opacity="0.7" />
        <circle cx="80.5" cy="68" r="4.5" fill="#fb923c" opacity="0.7" />

        <rect x="43" y="98" width="34" height="9" rx="4.5" fill="#fed7aa" stroke="#7c2d12" strokeWidth="3" />
        <rect x="46" y="107" width="28" height="9" rx="4.5" fill="#fdba74" stroke="#7c2d12" strokeWidth="3" />
        <path d="M53 117h14c-1 5-3.5 7-7 7s-6-2-7-7z" fill="#7c2d12" />
      </g>
    </svg>
  );
}
