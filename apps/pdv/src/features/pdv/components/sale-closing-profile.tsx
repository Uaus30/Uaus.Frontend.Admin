import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Eye, Loader2 } from "lucide-react";
import {
  CUSTOMER_GENDER,
  OBSERVED_AGE_RANGE,
  savePdvObservedProfile,
  type CustomerGenderCode,
  type ObservedAgeRangeCode,
} from "@workspace/api-client-react";
import { cn } from "@workspace/ui";
import { invalidatePeriodSales } from "@/hooks/use-cash-register";
import { saveQueuedSaleProfile } from "@/offline";

const GENDERS: ReadonlyArray<{ value: CustomerGenderCode; label: string }> = [
  { value: CUSTOMER_GENDER.Female, label: "Feminino" },
  { value: CUSTOMER_GENDER.Male, label: "Masculino" },
];

const AGE_RANGES: ReadonlyArray<{ value: ObservedAgeRangeCode; label: string }> = [
  { value: OBSERVED_AGE_RANGE.UpTo17, label: "Até 17" },
  { value: OBSERVED_AGE_RANGE.From18To34, label: "18–34" },
  { value: OBSERVED_AGE_RANGE.From35To59, label: "35–59" },
  { value: OBSERVED_AGE_RANGE.From60, label: "60+" },
];

type SaveState = "idle" | "saving" | "saved" | "error" | "lost";

interface SaleClosingProfileProps {
  /** O ID da venda no servidor; nulo na venda que ficou na fila sem internet. */
  saleId: number | null;
  /** A chave da venda na fila, para a venda sem internet levar o perfil junto. */
  clientReference: string | null;
}

function Chip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-9 flex-1 cursor-pointer rounded-lg border px-2 text-sm font-semibold transition-colors",
        selected
          ? "border-emerald-600 bg-emerald-600 text-white"
          : "border-border bg-background text-foreground hover:bg-muted/50",
      )}
    >
      {label}
    </button>
  );
}

/**
 * "Quem comprou?" na tela de encerramento da venda sem cliente identificado
 * (pedido do dono, 06/12/2026): o operador marca de olho o sexo e a idade
 * aparente, e o relatório "Perfil dos clientes" passa a enxergar também quem
 * não se cadastrou — a maior parte das vendas.
 *
 * - **Grava sozinho** quando os dois estão marcados: sem botão de salvar, que
 *   seria mais um toque com a fila andando. O verde e o "Anotado!" dizem que
 *   gravou; tocar noutro chip corrige (o servidor substitui).
 * - **Opcional:** "Nova venda" fecha a tela com ou sem a marca. Pergunta
 *   obrigatória aqui travaria o próximo cliente por um dado que é anotação.
 * - **Sem internet,** o perfil vai no corpo da venda que está na fila
 *   (`saveQueuedSaleProfile`). Se ela subiu no meio do caminho, a tela diz que
 *   o perfil ficou de fora, em vez de fingir que gravou.
 * - Os chips nunca ficam desabilitados enquanto grava: botão desabilitado perde
 *   o foco, e o bipe do cliente seguinte cairia fora da tela (`useTypeAhead`).
 */
export function SaleClosingProfile({ saleId, clientReference }: SaleClosingProfileProps) {
  const reduceMotion = useReducedMotion() === true;
  const queryClient = useQueryClient();
  const [gender, setGender] = useState<CustomerGenderCode | null>(null);
  const [ageRange, setAgeRange] = useState<ObservedAgeRangeCode | null>(null);
  const [state, setState] = useState<SaveState>("idle");
  // Só a resposta do último toque conta: dois toques rápidos não podem terminar
  // com o "Anotado!" do primeiro por cima do erro do segundo.
  const attempt = useRef(0);

  const save = async (nextGender: CustomerGenderCode | null, nextAge: ObservedAgeRangeCode | null) => {
    if (nextGender === null || nextAge === null) return;
    const current = ++attempt.current;
    setState("saving");
    try {
      let outcome: SaveState = "saved";
      if (saleId !== null) {
        await savePdvObservedProfile(saleId, nextGender, nextAge);
        void invalidatePeriodSales(queryClient);
      } else if (clientReference !== null) {
        outcome = (await saveQueuedSaleProfile(clientReference, nextGender, nextAge)) ? "saved" : "lost";
      } else {
        outcome = "lost";
      }
      if (current === attempt.current) setState(outcome);
    } catch {
      if (current === attempt.current) setState("error");
    }
  };

  const pickGender = (value: CustomerGenderCode) => {
    setGender(value);
    void save(value, ageRange);
  };
  const pickAge = (value: ObservedAgeRangeCode) => {
    setAgeRange(value);
    void save(gender, value);
  };

  const saved = state === "saved";

  return (
    <section
      aria-label="Perfil de quem comprou"
      className={cn(
        "rounded-xl border p-3 transition-colors",
        saved ? "border-emerald-500 bg-emerald-500/5" : "border-border",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Eye aria-hidden className="h-4 w-4 text-muted-foreground" />
          Quem comprou? <span className="font-normal text-muted-foreground">marque de olho</span>
        </p>
        <AnimatePresence>
          {state === "saving" && (
            <Loader2 aria-label="Gravando" className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          {saved && (
            <motion.span
              key="saved"
              role="status"
              className="flex items-center gap-1 text-sm font-bold text-emerald-700 dark:text-emerald-300"
              initial={reduceMotion ? false : { scale: 0.4, opacity: 0, rotate: -12 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 14 }}
            >
              <Check aria-hidden className="h-4 w-4" /> Anotado!
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2" role="group" aria-label="Sexo">
          {GENDERS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={gender === option.value}
              onClick={() => pickGender(option.value)}
            />
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="Idade aparente">
          {AGE_RANGES.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={ageRange === option.value}
              onClick={() => pickAge(option.value)}
            />
          ))}
        </div>
      </div>

      {state === "error" && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          Não deu para gravar o perfil. Toque de novo num dos botões.
        </p>
      )}
      {state === "lost" && (
        <p role="alert" className="mt-2 text-sm font-medium text-amber-600 dark:text-amber-400">
          A venda já subiu para o servidor sem o perfil; esta marca não ficou registrada.
        </p>
      )}
    </section>
  );
}
