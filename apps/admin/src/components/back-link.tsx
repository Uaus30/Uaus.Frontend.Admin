import type { ReactNode } from "react";
import { Link } from "wouter";
import { screenHistory } from "@/lib/screen-history";

type BackLinkProps = {
  /** A tela que o rótulo promete ("Voltar ao ranking"). */
  href: string;
  className?: string;
  children: ReactNode;
};

/**
 * O "voltar" que diz aonde leva.
 *
 * Se a pessoa veio mesmo dessa tela, volta no histórico em vez de empilhar outra
 * cópia dela: com o link comum, o voltar do celular reabria o detalhe que se
 * acabou de fechar. Veio de outro lugar (link salvo, atalho), navega — o rótulo é
 * promessa, e não pode levar a outra tela.
 */
export function BackLink({ href, className, children }: BackLinkProps) {
  return (
    <Link
      href={href}
      className={className}
      onClick={(event) => {
        if (screenHistory.goBackTo(href)) event.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
