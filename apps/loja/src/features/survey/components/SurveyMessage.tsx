import { useEffect, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, MessageCircleHeart, Pencil, Sparkles, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import type { PublicSurveyFollowUpDto } from "@workspace/api-client-react";
import { cn } from "@workspace/ui";
import { surveyPath } from "@/routes";
import { Confetti } from "./Confetti";

interface SurveyMessageProps {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  /** Ausente esconde o botão (pesquisa encerrada). */
  onEdit?: () => void;
  /** O convite para outra pesquisa. É só um link: cada endereço muda apenas a própria resposta. */
  followUp?: PublicSurveyFollowUpDto | null;
}

const BUTTON =
  "flex min-h-14 items-center justify-center gap-2 rounded-2xl px-6 font-bold transition-colors focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none";
const PRIMARY = "bg-primary text-lg text-white shadow-lg shadow-primary/25 hover:bg-primary-strong";
const SECONDARY = "border-2 border-border bg-white text-foreground hover:border-primary/50";

/**
 * Uma tela de recado da pesquisa: título, texto e os caminhos. Com convite, ele é o
 * botão principal, os produtos passam a segundo e o "Mudar" vira um link menor: três
 * botões iguais não dizem qual é o próximo passo.
 */
export function SurveyMessage({ icon: Icon, title, children, onEdit, followUp }: SurveyMessageProps) {
  const reduceMotion = useReducedMotion();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <motion.div
        initial={reduceMotion ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        className="flex h-24 w-24 items-center justify-center rounded-full bg-primary text-white shadow-xl shadow-primary/30"
      >
        <motion.span
          animate={reduceMotion ? undefined : { scale: [1, 1.18, 1] }}
          transition={{ duration: 0.9, delay: 0.5, repeat: 2 }}
        >
          <Icon className="h-12 w-12" fill={Icon === Heart ? "currentColor" : "none"} aria-hidden />
        </motion.span>
      </motion.div>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-3xl font-black text-balance text-foreground outline-none"
      >
        {title}
      </h1>
      <div className="max-w-sm text-base text-muted-foreground">{children}</div>
      <div className="mt-2 flex w-full max-w-sm flex-col gap-3">
        {followUp && (
          <>
            <p className="text-base font-semibold text-balance text-foreground">{followUp.invite}</p>
            <Link href={surveyPath(followUp.surveyKey)} className={cn(BUTTON, PRIMARY)}>
              <MessageCircleHeart className="h-5 w-5" aria-hidden />
              {followUp.buttonLabel}
            </Link>
          </>
        )}
        <Link href="/produtos" className={cn(BUTTON, followUp ? SECONDARY : PRIMARY)}>
          <Sparkles className="h-5 w-5" aria-hidden />
          Ver os produtos da loja
        </Link>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className={cn(
              BUTTON,
              followUp ? "min-h-12 text-muted-foreground underline hover:text-foreground" : SECONDARY,
            )}
          >
            <Pencil className="h-4 w-4" aria-hidden />
            Mudar minhas respostas
          </button>
        )}
      </div>
    </div>
  );
}

/** O agradecimento depois do envio, com confete. */
export function SurveyThanks({
  isUpdate,
  onEdit,
  followUp,
}: {
  isUpdate: boolean;
  onEdit: () => void;
  followUp?: PublicSurveyFollowUpDto | null;
}) {
  return (
    <>
      <Confetti />
      <SurveyMessage
        icon={Heart}
        title={isUpdate ? "Respostas atualizadas!" : "Muito obrigado!"}
        onEdit={onEdit}
        followUp={followUp}
      >
        <p>
          {isUpdate
            ? "Obrigado por voltar e contar melhor. A gente lê tudo com carinho."
            : "Sua opinião vale muito para a gente. Vamos ler cada resposta com carinho para deixar a Máximo 30 ainda melhor."}
        </p>
      </SurveyMessage>
    </>
  );
}
