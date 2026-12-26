import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui";
import { ArrowLeft, ArrowRight, Loader2, Lock } from "lucide-react";
import { describePeriod } from "../month-selection";
import { CompetencePicker } from "./CompetencePicker";
import { ReviewStep } from "./ReviewStep";
import type { useNewClosing } from "../hooks/useNewClosing";

interface NewClosingDialogProps {
  closing: ReturnType<typeof useNewClosing>;
}

/**
 * NewClosingDialog
 *
 * O novo fechamento em dois passos (26/12/2026): escolher o mês → conferir e
 * fechar. A prévia não persiste nada; ao confirmar, o servidor recalcula e
 * congela tudo. Renderiza o que `useNewClosing` devolve.
 */
export function NewClosingDialog({ closing }: NewClosingDialogProps) {
  const { step, preview, competence } = closing;
  const reviewing = step === "conferencia" && preview !== null;

  return (
    <Dialog open={closing.open} onOpenChange={(value) => !value && closing.closeNewClosing()}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" />
            {reviewing ? `Fechar ${describePeriod(preview)}` : "Novo fechamento"}
          </DialogTitle>
          <DialogDescription>
            {reviewing
              ? "Confira e feche. Os números já vêm prontos: não é preciso digitar nada."
              : "Escolha o mês a fechar. Nada é gravado neste passo."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1 pt-2">
          {reviewing ? (
            <ReviewStep
              preview={preview}
              isRecalculating={closing.isCalculating}
              costEntry={closing.costEntry}
              countedText={closing.countedText}
              onCountedChange={closing.setCountedText}
              balanceNotes={closing.balanceNotes}
              onBalanceNotesChange={closing.setBalanceNotes}
              cashCheck={closing.cashCheck}
              notes={closing.notes}
              onNotesChange={closing.setNotes}
            />
          ) : (
            <CompetencePicker
              year={competence.year}
              month={competence.month}
              yearOptions={competence.yearOptions}
              monthOptions={competence.monthOptions}
              isLoadingMonths={competence.isLoadingMonths}
              next={competence.next}
              disabled={closing.isCalculating}
              onYearChange={competence.handleYearChange}
              onMonthChange={competence.handleMonthChange}
              onApplySuggested={competence.applySuggested}
            />
          )}
        </div>

        {reviewing && closing.blockedReason && (
          <p className="text-sm text-destructive" role="alert">
            {closing.blockedReason}
          </p>
        )}

        <DialogFooter className="gap-2">
          {reviewing ? (
            <>
              <Button
                variant="outline"
                onClick={closing.backToCompetence}
                disabled={closing.isCalculating || closing.isSaving}
                className="gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
              <Button onClick={closing.handleConfirmClosing} disabled={!closing.canConfirm} className="gap-2">
                {closing.isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                Fechar o mês
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={closing.closeNewClosing} disabled={closing.isCalculating}>
                Cancelar
              </Button>
              <Button
                onClick={closing.handleCalculatePreview}
                disabled={closing.isCalculating || !competence.selected || competence.selected.disabled}
                className="gap-1.5"
              >
                {closing.isCalculating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Continuar
                <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
