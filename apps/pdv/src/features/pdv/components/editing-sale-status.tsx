import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@workspace/ui";
import { usePdvStore } from "@/stores/use-pdv-store";
import { ConfirmActionDialog } from "./confirm-action-dialog";

type EditingSaleStatusProps = {
  /** `badge` no cabeçalho do resumo; `strip` é a tira de ponta a ponta do celular. */
  variant?: "badge" | "strip";
  /** Devolve o cursor à busca quando a pergunta fecha. */
  onClosed?: () => void;
};

/**
 * "Editando #N" com a saída ao lado. Não mostra nada numa venda nova.
 *
 * A saída fica à vista, e não só na engrenagem: até 23/12/2026 ela existia apenas
 * como DESCARTAR EDIÇÃO dentro da gaveta, desabilitada com o carrinho vazio. Quem
 * tirava os itens ficava preso na edição, sem salvar nem sair.
 */
export function EditingSaleStatus({ variant = "badge", onClosed }: EditingSaleStatusProps) {
  const editingSaleId = usePdvStore((state) => state.editingSaleId);
  const discardEdit = usePdvStore((state) => state.cancelSale);

  // O número fica guardado com a pergunta: ao confirmar, `editingSaleId` zera antes
  // de o diálogo terminar de fechar, e o título piscaria sem número.
  const [question, setQuestion] = useState({ open: false, saleId: 0 });

  const strip = variant === "strip";

  return (
    <>
      {editingSaleId !== null && (
        <div
          className={
            strip
              ? "flex shrink-0 items-center justify-between gap-2 bg-amber-500/15 px-3 py-1"
              : "flex items-center gap-2"
          }
        >
          <span
            className={`whitespace-nowrap text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 ${
              strip ? "" : "rounded-full bg-amber-500/15 px-2 py-1"
            }`}
          >
            {strip ? `Editando a venda #${editingSaleId}` : `Editando #${editingSaleId}`}
          </span>
          <Button
            variant="outline"
            className="h-8 gap-1 whitespace-nowrap border-destructive/30 px-2 text-[10px] font-bold uppercase tracking-wider text-destructive hover:bg-destructive/10 cursor-pointer"
            onClick={() => setQuestion({ open: true, saleId: editingSaleId })}
          >
            <LogOut className="h-3.5 w-3.5" /> Sair da edição
          </Button>
        </div>
      )}

      <ConfirmActionDialog
        open={question.open}
        onOpenChange={(open) => setQuestion((current) => ({ ...current, open }))}
        title="Sair da edição?"
        description={`As alterações feitas na venda #${question.saleId} serão perdidas, e a venda continua registrada como estava.`}
        confirmLabel="Sair da edição"
        cancelLabel="Continuar editando"
        onConfirm={discardEdit}
        onClosed={onClosed}
      />
    </>
  );
}
