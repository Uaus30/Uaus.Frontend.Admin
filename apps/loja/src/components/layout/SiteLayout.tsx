import type { ReactNode } from "react";
import { useLocation } from "wouter";
import { isBareRoute } from "@/routes";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

/**
 * Moldura das páginas: cabeçalho e rodapé escuros e o conteúdo no meio. A rota
 * `bare` (a pesquisa) sai sem eles e desenha a própria.
 */
export function SiteLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  if (isBareRoute(location)) return <main>{children}</main>;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
