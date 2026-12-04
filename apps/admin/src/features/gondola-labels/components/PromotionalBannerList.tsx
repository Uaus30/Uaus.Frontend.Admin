import { useMemo } from "react";
import { Printer, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@workspace/ui";
import type { ShelfPrice } from "@workspace/core";
import { ShelfPriceView } from "@/components/shelf-price";
import {
  BANNER_MAX_COPIES,
  BANNER_NAME_MAX_CHARS,
  DEFAULT_BANNER_TITLE,
  bannerNameFits,
  type BannerTextMeasure,
} from "@/lib/promotion-banner";
import { BANNERS_PER_PAGE, createBannerNameMeasure } from "@/lib/promotion-banner-sheet";
import {
  bannerNameOfDraft,
  type PromotionalBannerDraft,
  type PromotionalBannerPatch,
} from "../promotional-banner";

interface PromotionalBannerListProps {
  items: PromotionalBannerDraft[];
  /** O texto da faixa vermelha, como digitado. Vazio = "PROMOÇÃO". */
  title: string;
  onTitleChange: (title: string) => void;
  /** O preço de agora do produto, com a promoção — o que a linha mostra ao lado do nome. */
  shelfOf: (item: PromotionalBannerDraft) => ShelfPrice;
  /** O texto do campo de preço: o digitado, ou o preço de agora. */
  priceInputOf: (item: PromotionalBannerDraft) => string;
  onUpdate: (index: number, patch: PromotionalBannerPatch) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
  /** Quantos banners saem no papel, somadas as cópias. */
  bannerCount: number;
  onPrint: () => void;
  /**
   * A régua do nome, em mm. Ausente, a do canvas do navegador
   * (`createBannerNameMeasure`); o teste passa a dele.
   */
  measureName?: BannerTextMeasure | null;
}

/**
 * A lista da aba Promocional: cada produto vira um banner amarelo de promoção,
 * com o nome e o preço editáveis SÓ para o papel e as cópias.
 *
 * Componente puro: a lista, a busca e a impressão vêm de `usePromotionalBanners`.
 * O aviso de nome cortado é o da modal de Promoções — mede o nome que vai sair
 * na fonte do banner, porque a terceira linha some no papel.
 */
export function PromotionalBannerList({
  items,
  title,
  onTitleChange,
  shelfOf,
  priceInputOf,
  onUpdate,
  onRemove,
  onClear,
  bannerCount,
  onPrint,
  measureName,
}: PromotionalBannerListProps) {
  const reguaPadrao = useMemo(
    () => (measureName === undefined ? createBannerNameMeasure() : null),
    [measureName],
  );
  const medirNome = measureName === undefined ? reguaPadrao : measureName;
  const folhas = Math.ceil(bannerCount / BANNERS_PER_PAGE);
  const resumo =
    bannerCount === 0
      ? "Nenhum banner na folha."
      : `${bannerCount} ${bannerCount === 1 ? "banner" : "banners"} · ${folhas} ${folhas === 1 ? "folha" : "folhas"}`;
  const rotulo =
    bannerCount === 0
      ? "Imprimir"
      : bannerCount === 1
        ? "Imprimir 1 banner"
        : `Imprimir ${bannerCount} banners`;

  return (
    <Card className="border-border/50 shadow-lg shadow-black/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Banners de Promoção</CardTitle>
        <CardDescription>
          O cartaz amarelo, {BANNERS_PER_PAGE} por folha A4, para qualquer produto — em promoção ou não. O
          preço vem o de agora e pode ser trocado; nome e preço mudam só no papel. Nada é gravado: a folha
          abre numa aba nova.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* Um título para a folha inteira, como na modal de Promoções: seis
            faixas diferentes na mesma folha pareceriam seis lojas. */}
        <div className="space-y-1">
          <Label htmlFor="promotional-banner-title" className="text-xs">
            Título do banner
          </Label>
          <Input
            id="promotional-banner-title"
            value={title}
            placeholder={DEFAULT_BANNER_TITLE}
            onChange={(event) => onTitleChange(event.target.value)}
            className="sm:w-72"
          />
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/60 px-4 py-8 text-center text-sm text-muted-foreground">
            Busque e adicione os produtos. Cada um vira um banner.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item, index) => {
              const nameId = `promotional-banner-name-${item.productId}`;
              const priceId = `promotional-banner-price-${item.productId}`;
              const copiesId = `promotional-banner-copies-${item.productId}`;
              const nomeNoPapel = bannerNameOfDraft(item);
              const nomeCortado = medirNome
                ? !bannerNameFits(nomeNoPapel, medirNome)
                : nomeNoPapel.length > BANNER_NAME_MAX_CHARS;

              return (
                <li key={item.productId} className="rounded-lg border border-border/50 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-foreground">{item.catalogName}</p>
                      <div className="mt-0.5 text-xs">
                        <ShelfPriceView shelf={shelfOf(item)} priceClassName="text-muted-foreground" />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      title="Tirar da folha"
                      aria-label={`Tirar ${item.catalogName} da folha`}
                      onClick={() => onRemove(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_7rem_6rem]">
                    <div className="col-span-2 space-y-1 sm:col-span-1">
                      <Label htmlFor={nameId} className="text-xs">
                        Nome no banner
                      </Label>
                      <Input
                        id={nameId}
                        value={item.name}
                        maxLength={BANNER_NAME_MAX_CHARS}
                        placeholder={item.catalogName}
                        onChange={(event) => onUpdate(index, { name: event.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={priceId} className="text-xs">
                        Preço (R$)
                      </Label>
                      <Input
                        id={priceId}
                        inputMode="decimal"
                        value={priceInputOf(item)}
                        onChange={(event) => onUpdate(index, { priceInput: event.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={copiesId} className="text-xs">
                        Cópias
                      </Label>
                      {/* Campo limpo mostra vazio, e não "0": o zero vira 1 no papel. */}
                      <Input
                        id={copiesId}
                        type="number"
                        min={1}
                        max={BANNER_MAX_COPIES}
                        value={item.copies === 0 ? "" : item.copies}
                        onChange={(event) => onUpdate(index, { copies: Number(event.target.value) })}
                      />
                    </div>
                  </div>

                  {nomeCortado && (
                    <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                      {item.name.trim()
                        ? "Este nome passa de duas linhas no banner e sai cortado: encurte."
                        : "O nome do cadastro passa de duas linhas no banner e sai cortado: escreva aqui um nome mais curto."}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-col gap-2 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">{resumo}</span>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClear} disabled={items.length === 0}>
              Limpar
            </Button>
            <Button type="button" onClick={onPrint} disabled={bannerCount === 0} className="gap-2">
              <Printer className="h-4 w-4" /> {rotulo}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
