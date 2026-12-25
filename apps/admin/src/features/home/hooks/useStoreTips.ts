import { useMemo } from "react";
import { useGetStoreTips, type StoreTipDto } from "@workspace/api-client-react";
import { describeStoreTip, type StoreTipText } from "../store-tip-text";

/** Uma sugestão com a frase dela, pronta para o cartão. */
export interface StoreTipView {
  key: string;
  tip: StoreTipDto;
  text: StoreTipText;
}

/**
 * Quanto a lista fica guardada depois que a pessoa sai do Início. O padrão são cinco
 * minutos; com trinta, quem volta de uma tela qualquer encontra a caixa já
 * preenchida, e a atualização (depois do `staleTime` padrão) acontece por trás.
 */
const KEEP_MS = 30 * 60_000;

/**
 * As sugestões do dia para a caixa da tela inicial.
 *
 * @param isOpen A caixa está aberta. Recolhida não busca: o Início é a primeira tela do
 *   celular, e a maioria das visitas só passa por ele.
 */
export function useStoreTips(isOpen: boolean) {
  const { data, isPending, isError, isFetching, refetch } = useGetStoreTips({
    query: { gcTime: KEEP_MS, enabled: isOpen },
  });

  const tips = useMemo<StoreTipView[]>(() => {
    if (!data) return [];
    return data.items.flatMap((tip) => {
      const text = describeStoreTip(tip, data);
      return text ? [{ key: `${tip.kind}-${tip.product.productGroupId}`, tip, text }] : [];
    });
  }, [data]);

  return {
    tips,
    isLoading: isPending,
    // Com a lista de antes na mão, a falha de uma atualização não apaga as ideias.
    isError: isError && !data,
    isRetrying: isFetching,
    retry: () => void refetch(),
  };
}
