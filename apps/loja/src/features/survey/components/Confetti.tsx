import { motion, useReducedMotion } from "framer-motion";

const COLORS = ["bg-primary", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-yellow-400"];
const PIECES = 48;

/** Número "sorteado" a partir do índice: o mesmo a cada render, sem peça pulando de lugar. */
function scatter(index: number, salt: number): number {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Chuva de confete, uma vez só. Com "reduzir movimento" ligado não aparece: o
 * agradecimento é o texto, o confete é a festa.
 */
export function Confetti() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;

  return (
    <div
      aria-hidden
      data-testid="confetti"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {Array.from({ length: PIECES }, (_, index) => (
        <motion.span
          key={index}
          className={`absolute top-0 h-3 ${index % 3 === 0 ? "w-3 rounded-full" : "w-2 rounded-sm"} ${COLORS[index % COLORS.length]}`}
          style={{ left: `${scatter(index, 1) * 100}%` }}
          initial={{ y: "-5vh", rotate: 0, opacity: 1 }}
          animate={{
            y: "105vh",
            x: (scatter(index, 2) - 0.5) * 160,
            rotate: (scatter(index, 3) - 0.5) * 1080,
            opacity: [1, 1, 0],
          }}
          transition={{
            duration: 2.4 + scatter(index, 4) * 1.8,
            delay: scatter(index, 5) * 0.7,
            ease: [0.25, 0.4, 0.6, 1],
          }}
        />
      ))}
    </div>
  );
}
