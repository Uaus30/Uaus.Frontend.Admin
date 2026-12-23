import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@workspace/ui";
import { Button } from "@workspace/ui";
import { Input } from "@workspace/ui";
import { Label } from "@workspace/ui";
import { Unlock, DollarSign, FileText, Loader2, Lock } from "lucide-react";
import { parseAmount, round2 } from "@/lib/checkout";
import { parseCashAmount } from "@/lib/cash-register";
import { formatCurrency } from "@workspace/core";
import { useToast } from "@workspace/ui";
import type { CashRegisterSessionDto, CashRegisterSessionSummaryDto } from "@workspace/api-client-react";

/** Mensagem de recusa do campo de dinheiro, conforme o motivo. */
const CASH_ERROR_MESSAGE = {
  invalido: "Digite um valor válido, como 150,00.",
  negativo: "O valor não pode ser negativo.",
} as const;

interface OpenCashRegisterDialogProps {
  requiresOpenSession: boolean;
  sessionId: number | null;
  loadingSession: boolean;
  /**
   * Abre o caixa. Devolve `true` quando deu certo — só então os campos são
   * limpos, para o operador não ter que redigitar o valor depois de uma falha.
   */
  onOpenRegister: (value: number, obs: string) => Promise<boolean>;
  onLogout: () => void;
}

export function OpenCashRegisterDialog({
  requiresOpenSession,
  sessionId,
  loadingSession,
  onOpenRegister,
  onLogout,
}: OpenCashRegisterDialogProps) {
  const { toast } = useToast();
  const [aberturaValor, setAberturaValor] = useState("");
  const [aberturaObs, setAberturaObs] = useState("");
  const [abrindoCaixa, setAbrindoCaixa] = useState(false);

  const handleAbrirCaixa = async () => {
    // Sem esta validação, campo vazio virava NaN e ia inteiro para a API.
    const amount = parseCashAmount(aberturaValor);
    if ("error" in amount) {
      toast({
        title: "Fundo de troco inválido",
        description: CASH_ERROR_MESSAGE[amount.error],
        variant: "destructive",
      });
      return;
    }

    setAbrindoCaixa(true);
    try {
      const aberto = await onOpenRegister(amount.value, aberturaObs);
      if (!aberto) return;
      setAberturaValor("");
      setAberturaObs("");
    } finally {
      setAbrindoCaixa(false);
    }
  };

  return (
    <Dialog open={requiresOpenSession && !sessionId && !loadingSession} onOpenChange={() => undefined}>
      <DialogContent className="sm:max-w-[450px] p-0 overflow-hidden bg-card border-border shadow-2xl [&>button]:hidden">
        <div className="bg-primary/10 p-6 border-b border-border/50">
          <DialogTitle className="text-xl font-display font-bold flex items-center gap-2">
            <Unlock className="w-5 h-5 text-primary" /> Abertura de Caixa
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Informe o fundo de troco para começar a vender.
          </DialogDescription>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="aberturaValor" className="text-sm font-semibold flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-primary" /> Fundo de Troco
            </Label>
            <Input
              id="aberturaValor"
              type="text"
              // Teclado numérico com vírgula no celular (07/10/2026).
              inputMode="decimal"
              placeholder="R$ 0,00"
              className="h-12 text-lg font-mono"
              value={aberturaValor}
              onChange={(e) => setAberturaValor(e.target.value)}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Dinheiro em espécie deixado na gaveta no início do turno.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="aberturaObs" className="text-sm font-semibold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-primary" /> Observações
            </Label>
            <textarea
              id="aberturaObs"
              placeholder="Opcional..."
              className="w-full min-h-[70px] p-3 rounded-lg border border-input bg-background/50 focus-visible:ring-primary/50 text-sm outline-none focus:border-primary transition-colors resize-none"
              value={aberturaObs}
              onChange={(e) => setAberturaObs(e.target.value)}
            />
          </div>

          <div className="flex gap-3">
            <Button variant="ghost" className="flex-1 cursor-pointer" onClick={onLogout}>
              Sair
            </Button>
            <Button
              className="flex-1 bg-gradient-to-r from-primary to-orange-600 font-bold text-white border-none cursor-pointer"
              onClick={handleAbrirCaixa}
              disabled={abrindoCaixa}
            >
              {abrindoCaixa ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Abrir Caixa
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface CloseCashRegisterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: CashRegisterSessionSummaryDto | null;
  session: CashRegisterSessionDto | null;
  onCloseRegister: (value: number, obs: string) => Promise<unknown>;
}

export function CloseCashRegisterDialog({
  open,
  onOpenChange,
  summary,
  session,
  onCloseRegister,
}: CloseCashRegisterDialogProps) {
  const { toast } = useToast();
  const [fechamentoDinheiro, setFechamentoDinheiro] = useState("");
  const [fechamentoObs, setFechamentoObs] = useState("");
  const [fechandoCaixa, setFechandoCaixa] = useState(false);

  const confirmFecharCaixa = async () => {
    // Mesma armadilha da abertura: gaveta vazia é um fechamento legítimo, mas
    // parseAmount("") devolve NaN — e era esse NaN que ia para o servidor.
    const amount = parseCashAmount(fechamentoDinheiro);
    if ("error" in amount) {
      toast({
        title: "Valor contado inválido",
        description: CASH_ERROR_MESSAGE[amount.error],
        variant: "destructive",
      });
      return;
    }

    setFechandoCaixa(true);
    try {
      await onCloseRegister(amount.value, fechamentoObs);
      setFechamentoDinheiro("");
      setFechamentoObs("");
      onOpenChange(false);
    } finally {
      setFechandoCaixa(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-card border-border shadow-2xl">
        <div className="bg-primary/10 p-6 border-b border-border/50">
          <DialogTitle className="text-xl font-display font-bold flex items-center gap-2">
            <Lock className="w-5 h-5 text-primary" /> Fechamento de Caixa
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Confirme os valores da sessão antes de encerrar o caixa.
          </DialogDescription>
        </div>

        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-4 bg-muted/20 p-4 rounded-xl border border-border/30">
            <div>
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">
                Total de Vendas
              </p>
              <p className="text-xl font-bold font-mono text-foreground">{summary?.salesCount ?? 0}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Faturamento</p>
              <p className="text-xl font-bold font-mono text-primary">
                {formatCurrency(summary?.revenue ?? 0)}
              </p>
            </div>
            <div className="col-span-2 h-px bg-border/40 my-1" />
            <div>
              <p className="text-xs text-muted-foreground uppercase font-bold">Fundo de Troco</p>
              <p className="text-sm font-semibold font-mono">
                {formatCurrency(session?.openingBalance ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase font-bold">Recebido em Dinheiro</p>
              <p className="text-sm font-semibold font-mono">{formatCurrency(summary?.cashAmount ?? 0)}</p>
            </div>
            {(summary?.refundedCashAmount ?? 0) > 0 && (
              <p className="col-span-2 flex justify-between text-xs font-mono">
                <span className="text-muted-foreground">Devolvido em dinheiro</span>
                <span className="font-semibold text-destructive">
                  - {formatCurrency(summary?.refundedCashAmount ?? 0)}
                </span>
              </p>
            )}
            <div className="col-span-2 rounded-lg bg-primary/5 border border-primary/20 p-3">
              <p className="text-xs text-primary uppercase font-bold">Esperado na Gaveta</p>
              <p className="text-lg font-bold font-mono text-primary">
                {formatCurrency(summary?.expectedCashAmount ?? 0)}
              </p>
            </div>

            {(summary?.byPaymentMethod.length ?? 0) > 0 && (
              <div className="col-span-2 space-y-1 pt-1">
                <p className="text-xs text-muted-foreground uppercase font-bold">Por Forma de Pagamento</p>
                {summary!.byPaymentMethod.map((entry) => (
                  <div key={entry.paymentMethodId} className="flex justify-between text-xs font-mono">
                    <span className="text-muted-foreground">
                      {entry.paymentMethodName} ({entry.count})
                    </span>
                    <span className="font-semibold">{formatCurrency(entry.amount)}</span>
                  </div>
                ))}
              </div>
            )}

            {(summary?.cancelledSalesCount ?? 0) > 0 && (
              <p className="col-span-2 text-[11px] text-muted-foreground">
                {summary!.cancelledSalesCount} venda(s) cancelada(s) não entram no faturamento.
              </p>
            )}
          </div>

          {/* O fechamento confere só a fila DESTE aparelho. Venda feita no
              celular de contingência e ainda presa nele seria recusada ao subir
              depois do fechamento (o servidor não aceita venda em caixa
              fechado) — 07/10/2026. */}
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            Vendeu pelo celular? Antes de fechar, abra o PDV nele com internet e espere a fila subir: venda
            que ficar presa lá é recusada depois do fechamento.
          </p>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fechamentoDinheiro" className="text-sm font-semibold flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-primary" /> Dinheiro em Espécie na Gaveta
              </Label>
              <Input
                id="fechamentoDinheiro"
                type="text"
                inputMode="decimal"
                placeholder="R$ 0,00"
                className="h-12 text-lg font-mono"
                value={fechamentoDinheiro}
                onChange={(e) => setFechamentoDinheiro(e.target.value)}
                autoFocus
              />
              {(() => {
                const counted = parseAmount(fechamentoDinheiro);
                if (isNaN(counted)) return null;
                const diff = round2(counted - (summary?.expectedCashAmount ?? 0));
                if (Math.abs(diff) < 0.01) {
                  return (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                      Confere com o esperado.
                    </p>
                  );
                }
                return (
                  <p className="text-xs text-destructive font-semibold">
                    {diff > 0 ? "Sobra" : "Falta"} de {formatCurrency(Math.abs(diff))}.
                  </p>
                );
              })()}
            </div>

            <div className="space-y-2">
              <Label htmlFor="fechamentoObs" className="text-sm font-semibold flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-primary" /> Observações
              </Label>
              <textarea
                id="fechamentoObs"
                placeholder="Explique qualquer evento ou divergência ocorrida na sessão (opcional)..."
                className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background/50 focus-visible:ring-primary/50 text-sm outline-none focus:border-primary transition-colors resize-none"
                value={fechamentoObs}
                onChange={(e) => setFechamentoObs(e.target.value)}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="ghost" className="flex-1 cursor-pointer" onClick={() => onOpenChange(false)}>
              Voltar
            </Button>
            <Button
              className="flex-1 bg-gradient-to-r from-primary to-orange-600 font-bold hover:scale-105 active:scale-95 transition-transform cursor-pointer text-white border-none"
              onClick={confirmFecharCaixa}
              disabled={fechandoCaixa}
            >
              {fechandoCaixa ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Confirmar Fechamento
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
