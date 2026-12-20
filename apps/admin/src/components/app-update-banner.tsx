import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { useAppUpdate } from "@/hooks/use-app-update";
import { RUNNING_BUILD } from "@/lib/published-build";

/**
 * Faixa "saiu uma versão nova", para quem está no meio de alguma coisa.
 *
 * Quem não está nem chega a vê-la: a tela recarrega sozinha (`useAppUpdate`). O
 * botão recarrega na hora, e o texto diz antes o que se perde — a escolha é de
 * quem sabe o que tem na tela.
 *
 * Avisa o `App` por `onVisibleChange` pelo mesmo motivo da faixa de conexão: o
 * deslocamento do menu lateral é a soma das faixas no ar.
 */
export function AppUpdateBanner({ onVisibleChange }: { onVisibleChange: (visible: boolean) => void }) {
  const available = useAppUpdate(RUNNING_BUILD);

  useEffect(() => onVisibleChange(available), [available, onVisibleChange]);

  if (!available) return null;

  return (
    <div
      role="status"
      className="z-[9999] flex h-10 shrink-0 items-center justify-center gap-3 bg-primary px-4 text-xs font-medium text-primary-foreground shadow-md sm:text-sm"
    >
      <span className="truncate">
        Saiu uma versão nova.
        <span className="hidden sm:inline">
          {" "}
          Salve o que está fazendo: ela entra quando você trocar de tela.
        </span>
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex shrink-0 items-center gap-1.5 rounded border border-current px-2 py-1 font-semibold hover:bg-white/15"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        Atualizar agora
      </button>
    </div>
  );
}
