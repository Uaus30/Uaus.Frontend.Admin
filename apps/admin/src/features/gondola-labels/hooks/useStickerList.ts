import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { searchPdvProducts, type ProductPdvSearchDto } from "@workspace/api-client-react";
import type { ShelfPrice } from "@workspace/core";
import { useToast } from "@workspace/ui";
import { useShelfPrice } from "@/hooks/use-shelf-price";
import { openPromotionBannerTab } from "@/lib/promotion-banner-sheet";
import { exactBarcodeMatches, scanToastOf, type BarcodeScanOutcome } from "../barcode-lookup";
import { PROMOTIONAL_BANNER } from "../promotional-banner";
import {
  addSticker,
  firstUnpricedSticker,
  stickerCount,
  stickerNameOf,
  stickerPriceInputOf,
  type StickerDraft,
  type StickerKind,
  type StickerPatch,
} from "../sticker-list";
import { UAUS_PLUS_LABEL } from "../uaus-plus-label";
import { useLabelProductSearch } from "./useLabelProductSearch";

/**
 * Janela em que um segundo clique em Imprimir é ignorado. O duplo clique (hábito
 * de balcão) abriria duas abas, cada uma com a caixa de impressão — o mesmo
 * defeito que a revisão de 16/10/2026 achou na modal de Promoções.
 */
export const PRINT_GUARD_MS = 1500;

/**
 * Uma lista avulsa das Etiquetas — a do banner (aba Promocional) ou a da
 * etiqueta Uaus+ —: os produtos, o título da folha e a abertura da folha numa
 * aba nova (ver `sticker-list.ts`). O `kind` diz o preço sem edição, o teto de
 * cópias e a folha; precisa ser uma constante de módulo, porque entra nas
 * dependências dos callbacks.
 *
 * A busca e a câmera são as da aba Comum, com instância própria: cada aba tem o
 * seu termo, e trocar de aba não apaga a busca da outra. O estado mora aqui, no
 * hook que a PÁGINA chama, e não no conteúdo da aba — o Radix desmonta a aba
 * escondida, e a lista sumiria a cada troca.
 */
export function useStickerList(kind: StickerKind) {
  const { toast } = useToast();
  const productSearch = useLabelProductSearch();
  const { shelfPriceOf } = useShelfPrice();

  const [items, setItems] = useState<StickerDraft[]>([]);
  /** O texto da faixa, como digitado. Vazio = o título padrão do tipo. */
  const [title, setTitle] = useState("");

  // A câmera responde de forma assíncrona; as cópias do aviso precisam da lista
  // atual, e não da que existia quando a câmera abriu.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const defaultPrice = useMemo(() => kind.defaultPrice(shelfPriceOf), [kind, shelfPriceOf]);

  const addProduct = useCallback(
    (product: ProductPdvSearchDto) => {
      setItems((current) => addSticker(current, product, kind.maxCopies));
    },
    [kind],
  );

  /** O "+" da busca: adiciona e esvazia o campo para o próximo, como na aba Comum. */
  const addFromSearch = (product: ProductPdvSearchDto) => {
    addProduct(product);
    productSearch.clear();
  };

  /**
   * Adiciona pelo código lido na câmera. Só entra sozinho o produto com o código
   * EXATO; mais de um vai para a busca, e a escolha fica com a pessoa.
   */
  const addByBarcode = async (code: string): Promise<BarcodeScanOutcome> => {
    try {
      const matches = exactBarcodeMatches(await searchPdvProducts(code, 5), code);
      if (matches.length === 0) return { kind: "not-found", code };
      if (matches.length > 1) {
        productSearch.searchNow(code);
        toast({
          title: "Mais de um produto com este código",
          description: `Escolha na busca o produto do código ${code}.`,
        });
        return { kind: "ambiguous", code };
      }

      const product = matches[0];
      const depois = addSticker(itemsRef.current, product, kind.maxCopies);
      addProduct(product);
      const outcome: BarcodeScanOutcome = {
        kind: "added",
        name: product.name,
        copies: depois.find((draft) => draft.productId === product.id)?.copies ?? 1,
      };
      toast({ title: "Adicionado pela câmera", description: scanToastOf(outcome) });
      return outcome;
    } catch (error) {
      console.error("Erro ao buscar o código lido:", error);
      return { kind: "error", code };
    }
  };

  const updateItem = (index: number, patch: StickerPatch) => {
    setItems((current) => current.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  };

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, i) => i !== index));
  };

  /** Recomeça do zero: a lista e o título, como o Limpar da aba Comum. */
  const clear = () => {
    setItems([]);
    setTitle("");
  };

  /** O preço de agora de um item (ou de um resultado da busca), com a promoção. */
  const shelfOf = useCallback(
    (draft: StickerDraft): ShelfPrice => shelfPriceOf(draft.productGroupId, draft.catalogPrice),
    [shelfPriceOf],
  );
  const searchResultShelf = (product: ProductPdvSearchDto): ShelfPrice =>
    shelfPriceOf(product.productGroupId, product.price);

  const priceInputOf = useCallback(
    (draft: StickerDraft) => stickerPriceInputOf(draft, defaultPrice),
    [defaultPrice],
  );

  const count = useMemo(() => stickerCount(items, kind.maxCopies), [items, kind]);

  const lastPrintRef = useRef(0);

  /**
   * Abre a folha numa aba nova, com a caixa de impressão na frente.
   *
   * SÍNCRONO de propósito: o `window.open` tem de acontecer dentro do clique,
   * senão o bloqueador de pop-up segura. Não há modal a fechar antes (o motivo
   * da espera na tela de Promoções), e nenhum aviso de sucesso: o `print()` da
   * aba nova congela o processo que ela divide com o admin, e um aviso animando
   * nesse instante ficaria preso na tela.
   */
  const print = () => {
    if (items.length === 0) return;
    const agora = Date.now();
    if (agora - lastPrintRef.current < PRINT_GUARD_MS) return;

    const semPreco = firstUnpricedSticker(items, defaultPrice);
    if (semPreco) {
      toast({
        title: kind.reviewTitle,
        description: `"${stickerNameOf(semPreco)}" precisa de um preço maior que zero.`,
        variant: "destructive",
      });
      return;
    }

    lastPrintRef.current = agora;
    if (!openPromotionBannerTab(kind.buildSheetHtml(items, defaultPrice, title))) {
      lastPrintRef.current = 0;
      toast({
        title: "O navegador bloqueou a aba da impressão",
        description: "Libere as janelas pop-up para este endereço e clique em Imprimir de novo.",
        variant: "destructive",
      });
    }
  };

  return {
    search: productSearch.search,
    setSearch: productSearch.setSearch,
    submitSearch: productSearch.submit,
    clearSearch: productSearch.clear,
    searchResults: productSearch.results,
    isSearching: productSearch.isSearching,
    hasSearched: productSearch.hasSearched,
    searchFailed: productSearch.hasFailed,
    searchResultShelf,
    items,
    title,
    setTitle,
    shelfOf,
    priceInputOf,
    addFromSearch,
    addByBarcode,
    updateItem,
    removeItem,
    clear,
    /** Quantas peças saem no papel, somadas as cópias. */
    count,
    print,
  };
}

/** A aba Promocional: o banner amarelo de promoção, para qualquer produto. */
export function usePromotionalBanners() {
  return useStickerList(PROMOTIONAL_BANNER);
}

/** A aba Uaus+: a etiqueta pequena de preço da parede Uaus+, para qualquer produto. */
export function useUausPlusLabels() {
  return useStickerList(UAUS_PLUS_LABEL);
}
