import { EXPENSE_CATEGORY } from "@workspace/api-client-react";
import {
  Button,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  formatDateInput,
  guardCalendarDismiss,
  parseDateInput,
} from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { WalletEntriesState } from "../hooks/useWalletEntries";

interface WalletEntryModalsProps {
  entries: WalletEntriesState;
  /** Lucro disponível agora: o teto do reinvestimento, que o servidor também confere. */
  availableProfit: number;
}

/**
 * As modais da Carteira (29/11/2026): lançar ou editar um custo do mês, e
 * reinvestir lucro no Capital de Giro. Data até hoje — é o que já aconteceu;
 * mês fechado e reinvestimento acima do lucro são recusados pelo servidor.
 */
export function WalletEntryModals({ entries, availableProfit }: WalletEntryModalsProps) {
  const expense = entries.expenseForm;
  const reinvestment = entries.reinvestmentForm;

  return (
    <>
      <Dialog open={entries.expenseOpen} onOpenChange={(open) => !open && entries.closeExpense()}>
        <DialogContent
          className="max-h-[90vh] max-w-lg overflow-y-auto"
          onInteractOutside={guardCalendarDismiss}
          onFocusOutside={guardCalendarDismiss}
        >
          <DialogHeader>
            <DialogTitle>{entries.editingExpense ? "Editar custo" : "Lançar custo"}</DialogTitle>
            <DialogDescription>
              Insumos (sacolas, pacotes de presente, limpeza) e gastos eventuais (conserto, contador). Entram
              nos custos do mês e saem do lucro disponível na hora.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={entries.submitExpense} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="expense-date">Data *</Label>
                <DatePicker
                  id="expense-date"
                  value={parseDateInput(expense.expenseDate)}
                  onChange={(date) =>
                    entries.setExpenseForm({ ...expense, expenseDate: formatDateInput(date) })
                  }
                  clearable={false}
                  maxDate={new Date()}
                  className="h-10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expense-category">Tipo *</Label>
                <Select
                  value={expense.category}
                  onValueChange={(value) => entries.setExpenseForm({ ...expense, category: value })}
                >
                  <SelectTrigger id="expense-category" className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={String(EXPENSE_CATEGORY.Supplies)}>Insumo</SelectItem>
                    <SelectItem value={String(EXPENSE_CATEGORY.Occasional)}>Eventual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-description">Descrição *</Label>
              <Input
                id="expense-description"
                placeholder="Ex.: sacolas kraft, conserto do freezer"
                maxLength={150}
                value={expense.description}
                onChange={(event) => entries.setExpenseForm({ ...expense, description: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-amount">Valor (R$) *</Label>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                min={0.01}
                placeholder="0,00"
                value={expense.amount}
                onChange={(event) => entries.setExpenseForm({ ...expense, amount: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expense-notes">Observação</Label>
              <Textarea
                id="expense-notes"
                maxLength={300}
                rows={2}
                value={expense.notes}
                onChange={(event) => entries.setExpenseForm({ ...expense, notes: event.target.value })}
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={entries.closeExpense}
                disabled={entries.isSavingExpense}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={entries.isSavingExpense}>
                {entries.isSavingExpense
                  ? "Salvando..."
                  : entries.editingExpense
                    ? "Salvar alterações"
                    : "Lançar custo"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={entries.reinvestmentOpen} onOpenChange={(open) => !open && entries.closeReinvestment()}>
        <DialogContent
          className="max-h-[90vh] max-w-lg overflow-y-auto"
          onInteractOutside={guardCalendarDismiss}
          onFocusOutside={guardCalendarDismiss}
        >
          <DialogHeader>
            <DialogTitle>Reinvestir lucro</DialogTitle>
            <DialogDescription>
              Leva dinheiro do lucro disponível para o Capital de Giro — por exemplo, para pagar uma compra
              sem passar da cota. Não sai dinheiro do caixa: muda a finalidade dele.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={entries.submitReinvestment} className="space-y-4 pt-2">
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              Lucro disponível agora: <span className="font-semibold">{formatCurrency(availableProfit)}</span>
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="reinvestment-date">Data *</Label>
                <DatePicker
                  id="reinvestment-date"
                  value={parseDateInput(reinvestment.reinvestmentDate)}
                  onChange={(date) =>
                    entries.setReinvestmentForm({ ...reinvestment, reinvestmentDate: formatDateInput(date) })
                  }
                  clearable={false}
                  maxDate={new Date()}
                  className="h-10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="reinvestment-amount">Valor (R$) *</Label>
                <Input
                  id="reinvestment-amount"
                  type="number"
                  step="0.01"
                  min={0.01}
                  max={availableProfit}
                  placeholder="0,00"
                  value={reinvestment.amount}
                  onChange={(event) =>
                    entries.setReinvestmentForm({ ...reinvestment, amount: event.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reinvestment-notes">Para quê</Label>
              <Input
                id="reinvestment-notes"
                placeholder="Ex.: parede Uaus+"
                maxLength={300}
                value={reinvestment.notes}
                onChange={(event) =>
                  entries.setReinvestmentForm({ ...reinvestment, notes: event.target.value })
                }
              />
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={entries.closeReinvestment}
                disabled={entries.isSavingReinvestment}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={entries.isSavingReinvestment}>
                {entries.isSavingReinvestment ? "Salvando..." : "Reinvestir"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
