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
import type { StickerDraft, StickerPatch } from "../sticker-list";
import { parsePriceInput } from "../types";
import {
  DEFAULT_UAUS_PLUS_TITLE,
  UAUS_PLUS_MAX_COPIES,
  uausPlusNameOf,
  uausPlusTitleOf,
} from "../uaus-plus-label";
import { UAUS_PLUS_LABELS_PER_PAGE, UAUS_PLUS_NAME_MAX_CHARS } from "../uaus-plus-sheet";
import { UausPlusLabelPreview } from "./UausPlusLabelPreview";

/** O preço e o nome da prévia com a lista vazia (ou o primeiro sem preço): os do esboço do dono. */
const PREVIEW_EXAMPLE_PRICE = 39.9;
const PREVIEW_EXAMPLE_NAME = "NOME DO PRODUTO";

interface UausPlusLabelListProps {
  items: StickerDraft[];
  /** O título da faixa, como digitado. Vazio = "Uaus+". */
  title: string;
  onTitleChange: (title: string) => void;
  /** O preço de agora do produto, com a promoção — o que a linha mostra ao lado do nome. */
  shelfOf: (item: StickerDraft) => ShelfPrice;
  /** O texto do campo de preço: o digitado, ou o de tabela. */
  priceInputOf: (item: StickerDraft) => string;
  onUpdate: (index: number, patch: StickerPatch) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
  /** Quantas etiquetas saem no papel, somadas as cópias. */
  count: number;
  onPrint: () => void;
}

/**
 * A lista da aba Uaus+: cada produto vira a etiqueta pequena de preço da parede
 * Uaus+, com o nome numa linha e o preço (os dois só no papel) e as cópias — uma
 * por peça, se quiser.
 *
 * Componente puro: a lista, a busca e a impressão vêm de `useUausPlusLabels`
 * (`useStickerList.ts`).
 */
export function UausPlusLabelList({
  items,
  title,
  onTitleChange,
  shelfOf,
  priceInputOf,
  onUpdate,
  onRemove,
  onClear,
  count,
  onPrint,
}: UausPlusLabelListProps) {
  const folhas = Math.ceil(count / UAUS_PLUS_LABELS_PER_PAGE);
  const resumo =
    count === 0
      ? "Nenhuma etiqueta na folha."
      : `${count} ${count === 1 ? "etiqueta" : "etiquetas"} · ${folhas} ${folhas === 1 ? "folha" : "folhas"}`;
  const rotulo =
    count === 0 ? "Imprimir" : count === 1 ? "Imprimir 1 etiqueta" : `Imprimir ${count} etiquetas`;
  const precoDoPrimeiro = items.length > 0 ? parsePriceInput(priceInputOf(items[0])) : 0;

  return (
    <Card className="border-border/50 shadow-lg shadow-black/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Etiquetas Uaus+</CardTitle>
        <CardDescription>
          A etiqueta pequena (4 × 3 cm, {UAUS_PLUS_LABELS_PER_PAGE} por folha A4) para fixar nos produtos da
          Uaus+ — e em qualquer outro. O preço vem o de tabela, porque a etiqueta fica no produto depois que a
          promoção acaba; troque se quiser. Nada é gravado: a folha abre numa aba nova.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <Label htmlFor="uaus-plus-title" className="text-xs">
              Título da etiqueta
            </Label>
            <Input
              id="uaus-plus-title"
              value={title}
              placeholder={DEFAULT_UAUS_PLUS_TITLE}
              onChange={(event) => onTitleChange(event.target.value)}
              className="sm:w-56"
            />
            <p className="text-xs text-muted-foreground">
              Um título para a folha inteira. O "+" sai em verde.
            </p>
          </div>
          <UausPlusLabelPreview
            title={uausPlusTitleOf(title)}
            name={items.length > 0 ? uausPlusNameOf(items[0]) : PREVIEW_EXAMPLE_NAME}
            price={precoDoPrimeiro > 0 ? precoDoPrimeiro : PREVIEW_EXAMPLE_PRICE}
          />
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/60 px-4 py-8 text-center text-sm text-muted-foreground">
            Busque e adicione os produtos. Cada um vira uma etiqueta.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item, index) => {
              const nameId = `uaus-plus-name-${item.productId}`;
              const priceId = `uaus-plus-price-${item.productId}`;
              const copiesId = `uaus-plus-copies-${item.productId}`;
              const shelf = shelfOf(item);
              // No combo o preço de agora já é o de tabela: o aviso é só da relâmpago e do Dia a Dia.
              const emPromocao = shelf.kind === "unit" && item.priceInput === null;
              // Só o nome do cadastro passa do limite: o campo não deixa digitar mais que isso.
              const nomeNoPapel = uausPlusNameOf(item);
              const nomeCortado = nomeNoPapel.endsWith("…") && item.name.trim() === "";

              return (
                <li key={item.productId} className="rounded-lg border border-border/50 p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-foreground">{item.catalogName}</p>
                      <div className="mt-0.5 text-xs">
                        <ShelfPriceView shelf={shelf} priceClassName="text-muted-foreground" />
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
                        Nome na etiqueta
                      </Label>
                      <Input
                        id={nameId}
                        value={item.name}
                        maxLength={UAUS_PLUS_NAME_MAX_CHARS}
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
                        max={UAUS_PLUS_MAX_COPIES}
                        value={item.copies === 0 ? "" : item.copies}
                        onChange={(event) => onUpdate(index, { copies: Number(event.target.value) })}
                      />
                    </div>
                  </div>

                  {nomeCortado && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      O nome do cadastro passa de {UAUS_PLUS_NAME_MAX_CHARS} letras e sai cortado: "
                      {nomeNoPapel}". Digite um mais curto, se quiser.
                    </p>
                  )}
                  {emPromocao && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Em promoção agora: a etiqueta sai no preço de tabela, a não ser que você digite outro.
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
            <Button type="button" onClick={onPrint} disabled={count === 0} className="gap-2">
              <Printer className="h-4 w-4" /> {rotulo}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
