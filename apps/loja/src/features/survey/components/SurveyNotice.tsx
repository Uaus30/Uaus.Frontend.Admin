import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";

/** Os corações pequenos que sobem em volta do grande: lado, tamanho e atraso. */
const FLOATING = [
  { x: -78, size: 22, delay: 0.3 },
  { x: 70, size: 28, delay: 0.7 },
  { x: -42, size: 16, delay: 1.1 },
  { x: 96, size: 18, delay: 1.5 },
  { x: -104, size: 26, delay: 1.9 },
  { x: 34, size: 14, delay: 2.2 },
];

/**
 * O recado entre duas perguntas, com o coração laranja batendo (pedido do dono,
 * 17/12/2026). Com "reduzir movimento" ligado fica o coração parado: o recado é a
 * frase.
 */
export function SurveyNotice({ children }: { children: string }) {
  const reduceMotion = useReducedMotion();
  const text = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    text.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
      <div
        aria-hidden
        data-testid="notice-heart"
        className="relative flex h-40 w-40 items-center justify-center"
      >
        {!reduceMotion &&
          FLOATING.map(({ x, size, delay }) => (
            <motion.span
              key={delay}
              className="absolute text-primary"
              initial={{ x, y: 30, opacity: 0, scale: 0.4 }}
              animate={{ y: -110, opacity: [0, 0.8, 0], scale: 1 }}
              transition={{ duration: 2.2, delay, repeat: 1, ease: "easeOut" }}
            >
              <Heart size={size} fill="currentColor" />
            </motion.span>
          ))}
        <motion.span
          className="text-primary drop-shadow-xl"
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 240, damping: 12 }}
        >
          <motion.span
            className="block"
            animate={reduceMotion ? undefined : { scale: [1, 1.15, 1, 1.1, 1] }}
            transition={{ duration: 1.1, delay: 0.5, repeat: 3, repeatDelay: 0.3 }}
          >
            <Heart className="h-32 w-32" fill="currentColor" strokeWidth={1} />
          </motion.span>
        </motion.span>
      </div>
      <h1
        ref={text}
        tabIndex={-1}
        className="max-w-md text-2xl leading-snug font-extrabold text-balance text-foreground outline-none"
      >
        {children}
      </h1>
    </div>
  );
}
