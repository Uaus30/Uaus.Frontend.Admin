import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { enumCode, PRODUCT_STATUS, setProductGroupShowOnSite } from "@workspace/api-client-react";
import { CATALOG_KEYS, RESOURCE_KEYS } from "@/hooks/use-catalog";
import type { ProductTableRow } from "../types";

/**
 * Alguma variação que a vitrine mostra: Ativa ou "Sem estoque" (`StorefrontService`).
 * O "Sem estoque" entrou em 19/12/2026, quando o status passou a seguir o saldo e o
 * produto novo passou a nascer assim, até a primeira entrada.
 */
function hasVisibleVariation(row: ProductTableRow): boolean {
  const visivel = (status: ProductTableRow["status"]) => {
    const codigo = enumCode(status, PRODUCT_STATUS);
    return codigo === PRODUCT_STATUS.Active || codigo === PRODUCT_STATUS.OutOfStock;
  };
  return visivel(row.status) || row.variations.some((variation) => visivel(variation.status));
}

/**
 * A primeira foto pela lupa só pergunta quando o cadastro não tinha foto, está
 * fora do site E tem variação que a vitrine mostra. Sem esta última, o "sim"
 * ligaria o interruptor de um rascunho ou inativo, e o aviso "publicado no site"
 * mentiria.
 */
export function shouldAskSiteAfterListPhoto(row: ProductTableRow): boolean {
  return row.images.length === 0 && !row.productGroup.showOnSite && hasVisibleVariation(row);
}

/**
 * A pergunta da primeira foto na LISTAGEM de produtos (decisão do dono,
 * 23/09/2026) — a mesma do editor (`useFirstPhotoSitePrompt`), para o outro
 * caminho que põe foto: a lupa da linha, que grava a imagem direto no servidor.
 *
 * Aqui não há "próximo Salvar": o "sim" liga o "Exibir no site" na hora, pela
 * rota própria (`setProductGroupShowOnSite`). Regravar o grupo inteiro com a
 * cópia que a linha tem na memória desfaria a edição que outra pessoa tivesse
 * feito no meio tempo.
 *
 * Quem chama é a página, depois de a foto ser gravada: `offerFor` recebe a linha
 * como estava ANTES da foto, que é o que diz se esta era a primeira.
 */
export function useListFirstPhotoSitePrompt() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [row, setRow] = useState<ProductTableRow | null>(null);

  const mutation = useMutation({
    mutationFn: (target: ProductTableRow) => setProductGroupShowOnSite(target.productGroupId, true),
    onSuccess: async (_, target) => {
      setRow(null);
      // O catálogo de grupos junto: é dele que o detalhe aberto por link lê o
      // "Exibir no site". Velho, ele mostraria o interruptor desligado, e o
      // próximo Salvar tiraria o produto do site sem ninguém perceber.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: RESOURCE_KEYS.products }),
        queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.productGroups }),
      ]);
      toast({
        title: "Produto publicado no site",
        description: `${target.name} passa a aparecer na vitrine.`,
      });
    },
    onError: (error: unknown) =>
      toast({
        title: 'Não foi possível ligar o "Exibir no site"',
        description: describeApiError(error, "Ligue pela aba Opcionais do cadastro."),
        error,
        variant: "destructive",
      }),
  });

  return {
    open: row !== null,
    isPublishing: mutation.isPending,
    /** Pergunta, se a foto recém-gravada foi a primeira de um cadastro fora do site. */
    offerFor(previous: ProductTableRow) {
      if (shouldAskSiteAfterListPhoto(previous)) setRow(previous);
    },
    publish() {
      if (row) mutation.mutate(row);
    },
    dismiss() {
      setRow(null);
    },
  };
}
