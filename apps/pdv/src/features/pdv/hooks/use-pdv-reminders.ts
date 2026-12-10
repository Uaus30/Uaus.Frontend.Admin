import { useEffect } from "react";
import { create } from "zustand";
import {
  COUPON_DISCOUNT_TYPE,
  enumCode,
  getPdvReminders,
  type PdvRemindersDto,
} from "@workspace/api-client-react";

/** Chave no `localStorage`: o lembrete sobrevive ao F5 e à queda de internet. */
const STORAGE_KEY = "pdv-reminders";

/** De quanto em quanto tempo o balcão relê os lembretes — o mesmo das promoções. */
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * Lê os lembretes gravados no aparelho. Valor inesperado é descartado em
 * silêncio (a regra de `stores/pdv-storage.ts`): sem lembrete o balcão vende
 * igual; com um lembrete corrompido, a tela poderia quebrar no meio da fila.
 */
export function parseStoredReminders(raw: string | null): PdvRemindersDto | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { loyaltyActive, stampMinimum, voucher, ...card } = parsed as Record<string, unknown>;
    if (typeof loyaltyActive !== "boolean" || !isNumber(stampMinimum)) return null;

    const reminders: PdvRemindersDto = { loyaltyActive, stampMinimum, ...parseStoredCard(card) };
    if (voucher === null || voucher === undefined) return reminders;
    if (typeof voucher !== "object") return null;

    const { campaignId, campaignName, value, minimumPurchase, endsAt } = voucher as Record<string, unknown>;
    if (!isNumber(campaignId) || typeof campaignName !== "string") return null;
    if (!isNumber(value) || !isNumber(minimumPurchase)) return null;
    if (endsAt !== undefined && endsAt !== null && typeof endsAt !== "string") return null;

    return {
      ...reminders,
      voucher: { campaignId, campaignName, value, minimumPurchase, endsAt: endsAt ?? null },
    };
  } catch {
    return null;
  }
}

/**
 * O cartão e o primeiro prêmio (10/12/2026), que desenham a pergunta do
 * FINALIZAR. Vêm juntos ou não vêm: um pedaço só desenharia o prêmio na casa
 * errada. Ausentes ou estranhos, a pergunta aparece sem o cartão — e o resto
 * dos lembretes continua valendo, porque a cópia de antes dessa data não os tem.
 */
function parseStoredCard(
  card: Record<string, unknown>,
): Pick<PdvRemindersDto, "stampsPerCard" | "firstRewardAt" | "firstRewardType" | "firstRewardValue"> {
  const { stampsPerCard, firstRewardAt, firstRewardType, firstRewardValue } = card;
  if (!isNumber(stampsPerCard) || !isNumber(firstRewardAt) || !isNumber(firstRewardValue)) return {};
  if (typeof firstRewardType !== "string" && typeof firstRewardType !== "number") return {};
  // A API manda o nome do enum ("Amount"); guardado, volta como veio.
  const type = enumCode(firstRewardType, COUPON_DISCOUNT_TYPE);
  if (type !== COUPON_DISCOUNT_TYPE.Percentage && type !== COUPON_DISCOUNT_TYPE.Amount) return {};
  return { stampsPerCard, firstRewardAt, firstRewardType, firstRewardValue };
}

function readStoredReminders(): PdvRemindersDto | null {
  try {
    return parseStoredReminders(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Os lembretes do balcão (06/12/2026): o programa de fidelidade (ligado e o
 * mínimo do carimbo) e o vale de volta da campanha que está valendo.
 *
 * Store, como o cartão fidelidade: quem lê é o lembrete do carrinho
 * (`PdvCartReminder`) e o checkout, que leva o vale para a tela de
 * encerramento, e os dois não se enxergam. Guardado no `localStorage`, e não no
 * IndexedDB: é um objeto pequeno, e uma store nova lá pediria subir o
 * `DATABASE_VERSION` (armadilha 4 do CLAUDE.md do front).
 */
export const usePdvRemindersStore = create<{
  reminders: PdvRemindersDto | null;
  setReminders: (reminders: PdvRemindersDto) => void;
}>((set) => ({
  reminders: readStoredReminders(),
  setReminders: (reminders) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
    } catch {
      // Sem espaço ou sem permissão: vale o que está na memória até o F5.
    }
    set({ reminders });
  },
}));

/**
 * Mantém os lembretes em dia com a API. Montado uma vez, na página do PDV.
 *
 * Erro é silêncio, como nas promoções (`usePromotions`): lembrete é ajuda ao
 * operador, não pré-requisito da venda, e o que está gravado continua valendo.
 * Um vale cadastrado no admin aparece no balcão em até cinco minutos.
 *
 * @param online A API está respondendo. Offline não tenta a rede.
 */
export function usePdvReminders(online: boolean) {
  const setReminders = usePdvRemindersStore((state) => state.setReminders);

  useEffect(() => {
    if (!online) return;
    let alive = true;

    const refresh = () =>
      getPdvReminders()
        .then((reminders) => {
          if (alive) setReminders(reminders);
        })
        .catch(() => {
          // Silêncio deliberado: ver acima.
        });

    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [online, setReminders]);
}
