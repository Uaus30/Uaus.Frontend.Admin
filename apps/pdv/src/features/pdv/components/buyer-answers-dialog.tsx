import { Loader2, Pencil } from "lucide-react";
import { BUYER_AGE_OPTIONS, BUYER_GENDER_OPTIONS, type SaleDto } from "@workspace/api-client-react";
import { formatBrasiliaDateTime, formatCurrency } from "@workspace/core";
import {
  Button,
  BuyerAnswersForm,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@workspace/ui";
import { useBuyerAnswers, useBuyerAnswersDialog } from "../hooks/use-buyer-answers";

/**
 * Corrigir as respostas do cliente de uma venda já finalizada, pelo histórico do
 * PDV (23/12/2026). Abre com o que está gravado marcado: o toque errado se
 * conserta tocando no certo e em "Salvar".
 */
export function BuyerAnswersDialog() {
  const { sale, open, seq, close } = useBuyerAnswersDialog();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden border-border bg-card p-0 sm:max-w-[440px]">
        {sale && <BuyerAnswersBody key={seq} sale={sale} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function BuyerAnswersBody({ sale, onClose }: { sale: SaleDto; onClose: () => void }) {
  const { answers, setAnswers, hasCustomer, problem, canSave, saving, submit } = useBuyerAnswers(
    sale,
    onClose,
  );

  return (
    <>
      <header className="border-b border-border/50 bg-primary/10 p-5 pr-12">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <Pencil className="h-5 w-5 text-primary" /> Corrigir respostas
        </DialogTitle>
        <DialogDescription>
          Venda #{sale.id} · {formatBrasiliaDateTime(sale.createdAt)} · {formatCurrency(sale.total)}
        </DialogDescription>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <BuyerAnswersForm
          value={answers}
          onChange={setAnswers}
          genderOptions={BUYER_GENDER_OPTIONS}
          ageOptions={BUYER_AGE_OPTIONS}
          hasCustomer={hasCustomer}
          problem={problem}
          disabled={saving}
        />
      </div>

      <footer className="flex gap-2 border-t border-border/50 bg-muted/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button variant="outline" className="h-11 flex-1" onClick={onClose} disabled={saving}>
          Voltar
        </Button>
        <Button
          className="h-11 flex-1 gap-2 font-bold"
          disabled={!canSave || saving}
          onClick={() => void submit()}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
        </Button>
      </footer>
    </>
  );
}
