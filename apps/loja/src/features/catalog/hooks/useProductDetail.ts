import { useMemo, useState } from "react";
import { useGetStorefrontProduct } from "@workspace/api-client-react";
import { describeApiError } from "@workspace/core";
import { productDetailPath } from "@/routes";
import { buildReservationMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import { isOutOfStock } from "../lib/stock";

export interface ProductDetailState {
  product: ReturnType<typeof useGetStorefrontProduct>["data"];
  isLoading: boolean;
  /** 404 do backend: oculto, excluído ou inexistente — a tela não distingue. */
  isNotFound: boolean;
  isError: boolean;
  errorMessage: string;
  selectedImageIndex: number;
  selectImage: (index: number) => void;
  isLightboxOpen: boolean;
  setLightboxOpen: (open: boolean) => void;
  /** Nome da variação escolhida; `undefined` = nenhuma escolhida ainda. */
  selectedVariation?: string;
  selectVariation: (name?: string) => void;
  /** Nada para vender: a tela troca o botão de reserva por um aviso. */
  isOutOfStock: boolean;
  /**
   * Link wa.me pronto com a mensagem de reserva do produto (e variação).
   * `undefined` enquanto carrega e no produto sem estoque.
   */
  reservationUrl?: string;
}

/**
 * Estado da tela de detalhe: galeria, variação escolhida e o link de reserva.
 *
 * O link de reserva é recalculado a cada escolha de variação para a mensagem
 * citar exatamente o que o cliente quer — nome de produto repete no catálogo,
 * e a URL incluída na mensagem é o que deixa a lojista abrir o cadastro certo.
 */
export function useProductDetail(productGroupId: number): ProductDetailState {
  const query = useGetStorefrontProduct(productGroupId);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState<string | undefined>(undefined);
  const [lastProductGroupId, setLastProductGroupId] = useState(productGroupId);

  // Navegou de um produto para outro: galeria, variação e lightbox voltam ao
  // início. Ajuste DURANTE o render (padrão do React para derivar estado de
  // prop): um efeito renderizaria um frame do produto novo com a galeria do
  // anterior antes de zerar.
  if (lastProductGroupId !== productGroupId) {
    setLastProductGroupId(productGroupId);
    setSelectedImageIndex(0);
    setSelectedVariation(undefined);
    setLightboxOpen(false);
  }

  const product = query.data;
  const outOfStock = product != null && isOutOfStock(product.stockBadge);

  // A opção escolhida pode ACABAR com a página aberta (a consulta refaz ao voltar
  // para a aba): ela deixa de estar escolhida, em vez de virar uma reserva do que
  // não existe.
  const chosenVariation = product?.variations.find((x) => x.name === selectedVariation && !x.outOfStock);

  const reservationUrl = useMemo(() => {
    if (!product || outOfStock) return undefined;

    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${productDetailPath(product.productGroupId)}`
        : undefined;

    // A variação escolhida manda no preço citado: ela é a que a cliente quer, e
    // o detalhe já carrega o promocional de cada uma.
    const escolhida = chosenVariation;

    return buildWhatsAppUrl(
      buildReservationMessage({
        name: product.name,
        price: escolhida?.price ?? product.price,
        priceMax: escolhida ? null : product.priceMax,
        promotionalPrice: escolhida ? escolhida.promotionalPrice : product.promotion?.price,
        promotionalPriceMax: escolhida ? null : product.promotion?.priceMax,
        variationName: escolhida?.name,
        url,
      }),
    );
  }, [product, outOfStock, chosenVariation]);

  return {
    product,
    isLoading: query.isLoading,
    isNotFound: query.isError && query.error.status === 404,
    isError: query.isError && query.error.status !== 404,
    errorMessage: query.error ? describeApiError(query.error) : "",
    selectedImageIndex,
    selectImage: setSelectedImageIndex,
    isLightboxOpen,
    setLightboxOpen,
    selectedVariation: chosenVariation?.name,
    selectVariation: setSelectedVariation,
    isOutOfStock: outOfStock,
    reservationUrl,
  };
}
