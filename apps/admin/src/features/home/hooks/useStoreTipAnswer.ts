import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { describeApiError } from "@workspace/core";
import { useToast } from "@workspace/ui";
import {
  getStoreTipsQueryKey,
  registerStoreTipEvent,
  undoStoreTipEvent,
  type StoreTipAnswerName,
  type StoreTipDto,
  type StoreTipsDto,
} from "@workspace/api-client-react";
import { UNDO_TOAST_MS, undoAction } from "@/components/undo-action";

/**
 * Quanto a caixa comemora antes de mostrar a próxima ideia. É também o que cobre a
 * ida ao servidor: sem um piso, na rede boa o "Boa!" piscaria sem dar para ler.
 */
export const THANKS_MS = 1200;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isSameTip = (a: StoreTipDto, b: StoreTipDto) =>
  a.kind === b.kind &&
  a.product.productGroupId === b.product.productGroupId &&
  a.companion?.productGroupId === b.companion?.productGroupId;

/**
 * "Já fiz" e "Pular" numa ideia do Início. A resposta fica no servidor, então a ideia
 * some em todos os aparelhos, e outra entra no lugar.
 *
 * Enquanto `answering` tem valor, a tela mostra o agradecimento no lugar da ideia. É
 * de propósito que a lista só troca por trás dele: tirar a ideia na hora e receber a
 * substituta depois mudaria o tamanho da lista duas vezes, e a caixa pularia de ideia.
 */
export function useStoreTipAnswer() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [answering, setAnswering] = useState<StoreTipAnswerName | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: getStoreTipsQueryKey() });

  async function undo(id: number) {
    try {
      await undoStoreTipEvent(id);
      await refresh();
    } catch (error) {
      toast({
        title: "Não deu para desfazer",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    }
  }

  async function save(tip: StoreTipDto, type: StoreTipAnswerName) {
    const saved = await registerStoreTipEvent(tip, type);

    await refresh();

    // A resposta já está gravada: se a busca da lista nova falhou, a ideia respondida não
    // pode voltar para a tela. Só depois da busca, senão o contador piscaria "2/7".
    const current = queryClient.getQueryData<StoreTipsDto>(getStoreTipsQueryKey());
    if (current?.items.some((item) => isSameTip(item, tip))) {
      queryClient.setQueryData<StoreTipsDto>(getStoreTipsQueryKey(), {
        ...current,
        items: current.items.filter((item) => !isSameTip(item, tip)),
      });
    }
    return saved;
  }

  async function answer(tip: StoreTipDto, type: StoreTipAnswerName) {
    if (answering) return;
    setAnswering(type);
    try {
      const [saved] = await Promise.all([save(tip, type), pause(THANKS_MS)]);
      toast({
        title: type === "Done" ? "Sugestão feita!" : "Sugestão pulada.",
        description: saved
          ? type === "Done"
            ? `Se ainda fizer sentido, ela volta daqui a ${saved.hiddenDays} dias.`
            : `Ela pode voltar daqui a ${saved.hiddenDays} dias.`
          : undefined,
        duration: UNDO_TOAST_MS,
        action: saved ? undoAction("Trazer a sugestão de volta", () => void undo(saved.id)) : undefined,
      });
    } catch (error) {
      toast({
        title: "Não deu para guardar a resposta",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    } finally {
      setAnswering(null);
    }
  }

  /**
   * O clique no botão de ação, para saber depois se as ideias são usadas. A pessoa já
   * está indo para a outra tela: se não gravar, perde-se uma contagem, e um aviso de
   * erro ali só atrapalharia.
   */
  function trackAction(tip: StoreTipDto) {
    registerStoreTipEvent(tip, "ActionOpened").catch(() => {});
  }

  return { answering, answer, trackAction };
}
