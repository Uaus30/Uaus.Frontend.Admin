import { useEffect, useLayoutEffect, useRef } from "react";
import { screenHistory } from "@/lib/screen-history";
import {
  isProductDetailEntry,
  PRODUCT_DETAIL_ENTRY_STATE,
  productDetailPathname,
  productGroupIdFromPathname,
  productsListPathname,
} from "../product-detail-route";

/**
 * Histórico do navegador a serviço da tela de detalhe do produto.
 *
 * O detalhe TEM rota — `/produtos/<grupo>/detalhes` —, mas divide a entrada do
 * `<Switch>` com a listagem para a página não desmontar entre as duas (o
 * porquê está em `product-detail-route.ts`). Quem manda no que aparece na tela
 * continua sendo o `open`; este hook é quem mantém a barra de endereços e o
 * botão voltar de acordo com ele.
 *
 * O desenho é o clássico de tela que troca sem trocar de página:
 *
 * - abrir **empurra** uma entrada de histórico com o caminho do detalhe; o id
 *   que nasce de um salvar apenas **substitui** a entrada corrente;
 * - a entrada de quem CHEGA por link (de Anomalias, do recebimento da compra) já
 *   é a do detalhe, então nada é empurrado;
 * - o "Voltar" da tela e o do aparelho são o MESMO passo (23/12/2026): o
 *   navegador volta uma entrada e o `popstate` fecha. Por isso quem veio de
 *   Anomalias volta para Anomalias, e não para a lista de Produtos;
 * - com alterações não salvas, o voltar pergunta antes, venha a pessoa de onde
 *   vier (`screenHistory.guardScreen`).
 *
 * As escritas são de `history` direto, e não do `setLocation` do wouter, porque
 * o que está sendo manipulado é a PILHA, não a rota corrente. O wouter observa
 * `pushState`/`replaceState`, então ele acompanha de qualquer jeito.
 */

function hrefOf(url: URL): string {
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Leva a barra de endereços de volta à listagem, sem mexer na pilha. */
function restoreListUrl(): void {
  const url = new URL(window.location.href);
  url.pathname = productsListPathname();
  window.history.replaceState(null, "", hrefOf(url));
}

type UseProductDetailHistoryParams = {
  /** A tela de detalhe está aberta? */
  open: boolean;
  /** Id do grupo em edição; `null` em cadastro novo ainda não salvo. */
  productId: number | null;
  /** Há alterações não salvas? Decide se o voltar pergunta antes de fechar. */
  isDirty: boolean;
  /** Fecha a tela sem perguntar nada — a decisão já foi tomada. */
  close: () => void;
  /** O voltar do navegador esbarrou em alterações não salvas: perguntar. */
  interceptClose: () => void;
};

type UseProductDetailHistoryResult = {
  /**
   * Sai do detalhe para onde a pessoa estava, sem perguntar.
   *
   * Quem fecha é o `popstate`: fechar aqui, antes dele, mostraria a listagem por
   * um instante a quem vai voltar para Anomalias. Sem tela anterior (link colado,
   * aba nova), só fecha, e a listagem aparece.
   */
  leaveDetail: () => void;
};

export function useProductDetailHistory({
  open,
  productId,
  isDirty,
  close,
  interceptClose,
}: UseProductDetailHistoryParams): UseProductDetailHistoryResult {
  /** `open` da última vez que o efeito da URL rodou. */
  const wasOpenRef = useRef(false);
  // Espelhos legíveis dentro dos ouvintes, que não re-assinam a cada render.
  const openRef = useRef(open);
  const closeRef = useRef(close);
  const interceptRef = useRef(interceptClose);

  useLayoutEffect(() => {
    openRef.current = open;
    closeRef.current = close;
    interceptRef.current = interceptClose;
  });

  // URL: espelha abrir/fechar e o id que nasce do primeiro salvar.
  useEffect(() => {
    if (open) {
      // Cadastro novo ainda não salvo não tem id, e por isso fica no caminho da
      // listagem: uma rota `/produtos/null/detalhes` seria mentira, e o id aparece
      // sozinho no primeiro salvar.
      const url = new URL(window.location.href);
      url.pathname = productId !== null ? productDetailPathname(productId) : productsListPathname();

      // Já aberto: é o id que acabou de nascer. Chegou por link ou recarga: a
      // entrada corrente JÁ é a do detalhe, e empurrar outra criaria um voltar que
      // não sai de lugar nenhum.
      if (wasOpenRef.current || isProductDetailEntry(productId)) {
        window.history.replaceState(PRODUCT_DETAIL_ENTRY_STATE, "", hrefOf(url));
      } else {
        window.history.pushState(PRODUCT_DETAIL_ENTRY_STATE, "", hrefOf(url));
      }
    } else if (isProductDetailEntry()) {
      // Fechou sem voltar no histórico: não havia tela anterior.
      if (wasOpenRef.current) restoreListUrl();
      // A página montou numa entrada marcada (F5 num cadastro sem salvar, ou a volta
      // de outro menu para ele): o que aparece é a listagem. Com a marca, o próximo
      // produto aberto tomaria o lugar dela, e o voltar a pularia. O endereço fica: se
      // for o de um detalhe, `useProductDetailFromUrl` está a caminho de abri-lo.
      else window.history.replaceState(null, "");
    }

    wasOpenRef.current = open;
  }, [open, productId]);

  // Alterações não salvas: o voltar do navegador pergunta em vez de sair.
  const isGuarded = open && isDirty;
  useLayoutEffect(() => {
    if (!isGuarded) return;
    return screenHistory.guardScreen(() => interceptRef.current());
  }, [isGuarded]);

  // O navegador voltou (ou avançou) uma tela. O voltar que fecha um diálogo do
  // detalhe não chega aqui: o `screenHistory` o consome.
  useEffect(() => {
    function onPopState() {
      if (openRef.current) {
        closeRef.current();
        return;
      }
      // Entrada órfã no caminho do detalhe (avançar depois de fechar, por exemplo):
      // devolve para a listagem, senão a barra de endereços promete um detalhe que
      // a tela não está mostrando.
      if (productGroupIdFromPathname(window.location.pathname) !== null) restoreListUrl();
    }

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return { leaveDetail: () => screenHistory.goBack(() => closeRef.current()) };
}
