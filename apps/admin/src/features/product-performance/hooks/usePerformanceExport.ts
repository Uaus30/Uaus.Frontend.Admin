import { useState } from "react";
import { useToast } from "@workspace/ui";
import { describeApiError, toDateKey } from "@workspace/core";
import {
  getLatestProductPerformanceList,
  getProductPerformanceList,
  type ProductPerformanceList,
} from "@workspace/api-client-react";
import { exportPerformanceToXlsx, LIST_INFO } from "../lib/export-performance";

/** De onde a exportação tira a lista: a mesma origem do relatório que está na tela. */
export type PerformanceExportSource = {
  /** O período padrão lê a apuração; qualquer outro calcula ao vivo. */
  usaApuracao: boolean;
  startDate: string;
  endDate: string;
};

export interface PerformanceExport {
  /** Baixa a lista INTEIRA e gera `desempenho-<lista>-<data>.xlsx`. */
  exportList: (list: ProductPerformanceList) => Promise<void>;
  /** A lista sendo gerada agora, para o botão dela — e só dela — mostrar a espera. */
  exporting: ProductPerformanceList | null;
}

/**
 * A exportação das três listas da tela (04/12/2026).
 *
 * <b>Pede a lista ao servidor no clique</b>, e não usa o que está em memória: a
 * tela traz as cem primeiras de cada lista, e o pedido do dono foi a lista
 * completa — eram 401 parados no dia. Também ignora a busca e o card em foco:
 * "lista completa" com metade das linhas filtradas por um recorte esquecido na
 * tela seria a planilha mentindo em silêncio.
 *
 * <b>A origem acompanha a da tela.</b> No período padrão a lista vem da mesma
 * apuração do relatório (`/ultima/lista`); em outro período, do cálculo ao vivo
 * com as mesmas datas. Misturar as duas faria a planilha discordar da tela que
 * a gerou — o saldo de ontem às 19h de um lado, o de agora do outro.
 */
export function usePerformanceExport({
  usaApuracao,
  startDate,
  endDate,
}: PerformanceExportSource): PerformanceExport {
  const { toast } = useToast();
  const [exporting, setExporting] = useState<ProductPerformanceList | null>(null);

  async function exportList(list: ProductPerformanceList) {
    setExporting(list);
    try {
      const lista = usaApuracao
        ? await getLatestProductPerformanceList(list)
        : await getProductPerformanceList(list, { startDate, endDate });

      if (lista.products.length === 0) {
        toast({
          title: "Nada para exportar",
          description: "Esta lista está vazia no período escolhido.",
          variant: "warning",
        });
        return;
      }

      await exportPerformanceToXlsx(lista, `${LIST_INFO[list].arquivo}-${toDateKey(new Date())}.xlsx`);
      toast({ title: "Planilha gerada", description: `${lista.products.length} produto(s) exportado(s).` });
    } catch (error) {
      toast({
        title: "Erro ao exportar",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  }

  return { exportList, exporting };
}
