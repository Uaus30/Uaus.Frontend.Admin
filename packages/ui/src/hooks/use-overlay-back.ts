import * as React from "react";

/**
 * Avisa a aplicação que uma camada (diálogo, confirmação, gaveta) abriu.
 *
 * Recebe o "feche-se" da camada e devolve o "já fechei". Quem implementa decide o
 * que fazer com isso — no Admin, uma entrada no histórico do navegador, para o
 * voltar do celular fechar o diálogo em vez de sair da tela.
 */
export type RegisterOverlay = (close: () => void) => () => void;

const OverlayBackContext = React.createContext<RegisterOverlay | null>(null);

/**
 * Liga o voltar às camadas de todo o app que o envolve.
 *
 * É opcional de propósito: sem ele (PDV e loja) os diálogos se comportam como
 * sempre. O kit não conhece histórico nem roteador; só anuncia abrir e fechar.
 */
export const OverlayBackProvider = OverlayBackContext.Provider;

type OverlayRootProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/**
 * O estado de aberto de uma camada, já anunciado ao {@link OverlayBackProvider}.
 *
 * Assume também o diálogo NÃO controlado (`DialogTrigger` sem `open`, como o "Como
 * ler esta tela" do BI): o Radix não conta para fora quando ele abre, e sem isso o
 * voltar continuaria saindo da tela só nesses.
 */
export function useOverlayRoot({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
}: OverlayRootProps) {
  const register = React.useContext(OverlayBackContext);
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;

  function changeOpen(next: boolean) {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  }

  // Espelho: quem registrou guarda UMA função, e ela precisa chamar o
  // `onOpenChange` do render atual (o "há alterações não salvas?" muda no meio).
  const changeOpenRef = React.useRef(changeOpen);
  React.useLayoutEffect(() => {
    changeOpenRef.current = changeOpen;
  });

  // `useLayoutEffect`: quando um diálogo fecha e outro abre no mesmo passo, a saída
  // do primeiro e a entrada do segundo chegam juntas, e a entrada do histórico é
  // reaproveitada em vez de desfeita e refeita.
  React.useLayoutEffect(() => {
    if (!open || register === null) return;
    return register(() => changeOpenRef.current(false));
  }, [open, register]);

  return { open, onOpenChange: changeOpen };
}
