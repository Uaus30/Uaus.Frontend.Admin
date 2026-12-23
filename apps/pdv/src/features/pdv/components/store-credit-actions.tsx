import { MessageCircle, Printer } from "lucide-react";
import { buildStoreCreditText, printStoreCredit, resolveStoreInfo } from "@workspace/receipt";
import { Button, useToast } from "@workspace/ui";
import { useCompanySettings } from "@/hooks/use-company-settings";
import { usePdvScreen } from "@/hooks/use-pdv-screen";
import { whatsappReceiptUrl } from "@/lib/whatsapp";

export type StoreCreditActionsProps = {
  code: string;
  amount: number;
  /** A compra que teve o item devolvido. */
  saleId: number;
  issuedAt: string | Date;
  customerName?: string | null;
  customerPhone?: string | null;
};

/** Entregar o vale ao cliente: no papel (só no balcão) ou pelo WhatsApp. */
export function StoreCreditActions({ customerPhone, ...ticket }: StoreCreditActionsProps) {
  const desk = usePdvScreen() === "desk";
  const { settings } = useCompanySettings();
  const { toast } = useToast();
  const data = { ...ticket, store: resolveStoreInfo(settings) };

  return (
    <>
      {desk && (
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() =>
            void printStoreCredit(data).catch(() =>
              toast({
                title: "Não foi possível abrir a impressão",
                description: `O vale ${ticket.code} está valendo. Anote o código para o cliente.`,
                variant: "destructive",
              }),
            )
          }
        >
          <Printer className="h-4 w-4" aria-hidden /> Imprimir
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="gap-2"
        onClick={() =>
          window.open(whatsappReceiptUrl(buildStoreCreditText(data), customerPhone), "_blank", "noopener")
        }
      >
        <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
      </Button>
    </>
  );
}
