import type { CSSProperties } from "react";
import type { StoreTipAnswerName } from "@workspace/api-client-react";

/** Para onde cada pedacinho da festa voa, e a cor dele. */
const CONFETTI = [
  { x: "-7rem", y: "-3.5rem", className: "bg-orange-500" },
  { x: "-4rem", y: "-5rem", className: "bg-yellow-400" },
  { x: "0rem", y: "-5.5rem", className: "bg-pink-500" },
  { x: "4rem", y: "-5rem", className: "bg-sky-500" },
  { x: "7rem", y: "-3.5rem", className: "bg-orange-500" },
  { x: "-6rem", y: "3rem", className: "bg-sky-500" },
  { x: "-2rem", y: "4.5rem", className: "bg-yellow-400" },
  { x: "2.5rem", y: "4.5rem", className: "bg-orange-500" },
  { x: "6rem", y: "3rem", className: "bg-pink-500" },
];

const TEXTS: Record<StoreTipAnswerName, { title: string; detail: string }> = {
  Done: { title: "Boa! Mais uma sugestão feita.", detail: "Buscando a próxima…" },
  Skipped: { title: "Certo, essa fica para depois.", detail: "Buscando a próxima…" },
};

/** O que aparece entre a resposta e a próxima sugestão. Só o "Já fiz" solta confete. */
export function StoreTipThanks({ answer }: { answer: StoreTipAnswerName }) {
  const { title, detail } = TEXTS[answer];

  return (
    <div className="animate-tip-in relative flex flex-col items-center justify-center gap-1 text-center [grid-area:1/1]">
      {answer === "Done" && (
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
          {CONFETTI.map(({ x, y, className }) => (
            <span
              key={`${x}${y}`}
              className={`animate-tip-confetti absolute h-3 w-2 rounded-sm ${className}`}
              style={{ "--tip-x": x, "--tip-y": y } as CSSProperties}
            />
          ))}
        </span>
      )}
      <p className="font-display text-xl font-extrabold leading-snug text-orange-950 @xl:text-2xl">{title}</p>
      <p className="text-sm text-orange-900">{detail}</p>
    </div>
  );
}
