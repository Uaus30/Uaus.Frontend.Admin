import type { ReactNode } from "react";
import { Link } from "wouter";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import logoUrl from "@/assets/logo.png";

interface SurveyFrameProps {
  /** De 0 a 1; ausente esconde a barra. */
  progress?: number;
  children: ReactNode;
}

/**
 * A moldura da pesquisa: a marca e a barra de progresso, sem o menu e o rodapé
 * do site. Quem abriu o link do grupo veio responder; cada saída a mais na tela
 * é gente que não termina.
 */
export function SurveyFrame({ progress, children }: SurveyFrameProps) {
  return (
    // `clip`: a pergunta entra deslizando da direita, e sem ele a página alargaria no celular
    // (smoke de 17/12/2026). `hidden` criaria uma área de rolagem e soltaria o pé fixo.
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="bg-foreground shadow-lg">
        <div className="mx-auto flex max-w-xl items-center px-4 py-2.5">
          <Link
            href="/"
            aria-label="Ir para o site da loja"
            className="flex items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <img src={logoUrl} alt="" className="h-11 w-11 object-contain" />
            <span className="flex flex-col">
              <span className="font-display text-2xl leading-none font-black text-primary">{SITE_NAME}</span>
              <span className="font-display text-[0.65rem] font-bold tracking-[0.2em] text-white/80">
                {SITE_TAGLINE}
              </span>
            </span>
          </Link>
        </div>
        {progress !== undefined && (
          <div
            role="progressbar"
            aria-label="Andamento da pesquisa"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="h-1.5 bg-white/15"
          >
            <div
              className="h-full rounded-r-full bg-primary transition-[width] duration-300"
              style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
            />
          </div>
        )}
      </header>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-6">{children}</div>
    </div>
  );
}
