import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, MessageSquareWarning } from "lucide-react";
import { useLocation } from "wouter";
import { Button, ConfirmDialog } from "@workspace/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui";
import { useToast } from "@workspace/ui";
import { PRODUCT_STATUS } from "@workspace/api-client-react";
import { useScreenState } from "@/hooks/use-screen-state";
import type { useProductEditor } from "../../hooks/useProductEditor";
import type { ProductGrade, SpotlightBannerKind, VariationDraft } from "../../types";
import { resolveBarcodeInput } from "@workspace/core";
import { nomeExibidoDaVariacao, opcoesDeVariacao } from "../../lib/variationNames";
import { collectPastedImageFiles, optimizePastedImages } from "../../lib/pasteProductImages";
import { aboveCoreLineItems, belowCostItems, validateProductForm } from "../../lib/validateProductForm";
import { aboveCoreLineQuestion } from "@/lib/uaus-plus";
import { resolveMarginBase } from "../../lib/costAndStock";
import { useProductForEntry } from "../../hooks/useProductForEntry";
import { useFirstPhotoSitePrompt } from "../../hooks/editor/useFirstPhotoSitePrompt";
import { ProductNotesAlert } from "./ProductNotesAlert";
import { ProductDetailActions } from "./ProductDetailActions";
import { ProductEditorDialogs } from "./ProductEditorDialogs";
import { VariationGradesModal } from "./VariationGradesModal";
import { ProductGeneralTab } from "./ProductGeneralTab";
import { ProductStockTab } from "./ProductStockTab";
import { ProductSalesTab } from "./ProductSalesTab";
import { ProductWebImageSearch } from "./ProductWebImageSearch";
import { ProductPerformanceTab } from "../performance/ProductPerformanceTab";
import { ProductHistoryTimeline } from "../ProductHistoryTimeline";
import { ProductStockCountBanner } from "./ProductStockCountBanner";
import { ProductDetailMenu } from "./ProductDetailMenu";
import { ProductPromotionBadge } from "./ProductPromotionBadge";
import { useProductGroupPromotion } from "../../hooks/useProductGroupPromotion";
import {
  promotionCreateForProductPathname,
  promotionDetailPathname,
} from "@/features/promotions/promotion-route";

type ProductDetailScreenProps = {
  editor: ReturnType<typeof useProductEditor>;
  /** Aba aberta na montagem. O menu "Estoque" da listagem cai direto no lançamento. */
  initialTab?: "dados" | "estoque" | "vendas";
  /**
   * Variação já escolhida na aba de Estoque, quando quem abriu a tela sabe qual
   * é — o recebimento de uma compra. Id que não pertença ao grupo é ignorado
   * pela própria aba.
   */
  initialStockProductId?: number | null;
  /**
   * Abre o "Corrigir estoque" da aba Estoque sozinho, uma vez — o atalho do PDV
   * para o produto sem estoque (`?corrigir=1`). Só na variação pedida: se ela
   * não for do grupo, a aba cai na padrão e a contagem NÃO abre, porque contar
   * na variação errada lança sobra numa e falta noutra.
   */
  initialStockCount?: boolean;
  /** Pediu para sair (voltar, cancelar) — a página decide se confirma antes. */
  onRequestClose: () => void;
  /** O produto foi excluído pelo menu de ações: a página fecha o detalhe, sem perguntar. */
  onDeleted: () => void;
  /** Abre o banner de destaque do produto (menu de ações). Ausente, os banners não aparecem. */
  onSpotlight?: (productGroupId: number, productName: string, kind: SpotlightBannerKind) => void;
};

/**
 * Para onde o "Avançar" leva a partir de cada aba.
 *
 * Dados → Estoque é o caminho do cadastro de mercadoria nova (cadastrar e
 * lançar o que chegou). Das outras abas ele volta para Dados: o Avançar é um par
 * de idas e vindas, não um carrossel.
 */
const PROXIMA_ABA: Record<string, "dados" | "estoque"> = {
  dados: "estoque",
  estoque: "dados",
  vendas: "dados",
  desempenho: "dados",
  historico: "dados",
};

const ROTULO_DA_ABA: Record<string, string> = {
  dados: "Dados",
  estoque: "Estoque",
  vendas: "Vendas",
  desempenho: "Desempenho",
  historico: "Histórico",
};

/**
 * Enter num campo NÃO salva o cadastro: salvar é só o clique em Salvar ou
 * Avançar.
 *
 * O leitor de código de barras digita o código e termina com um Enter, e Enter
 * num campo de formulário envia o formulário — é o envio implícito do navegador.
 * O bip no campo do código salvava o produto sozinho; no cadastro que veio de
 * uma compra, salvava SEM a entrada de estoque, que só se lança pelo Avançar
 * (relato do dono, 23/09/2026). Barrar só o campo do código não bastava: o bip
 * cai no campo que estiver com o foco, e no Nome gravaria o código colado ao
 * nome.
 *
 * Só vale para o que está DENTRO deste form no DOM. A modal de entrada da aba
 * Estoque é portal, tem `<form>` próprio e o Enter dela continua enviando — o
 * evento chega aqui pela árvore do React, como o submit (ver `handleLocalSubmit`).
 */
function impedirEnvioPeloEnter(event: React.KeyboardEvent<HTMLFormElement>) {
  if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
  if (!event.currentTarget.contains(event.target)) return;

  event.preventDefault();
}

/**
 * Tela de detalhe do produto, em três abas.
 *
 * Substituiu a modal de edição em 30/08/2026. A modal empilhava tudo numa
 * rolagem só e escondia cinco campos atrás de um botão de olho que nada na tela
 * anunciava; e o estoque do produto ficava a uma navegação de distância, na
 * listagem de entradas filtrada por produto, que tirava a pessoa do cadastro.
 * Essa listagem deixou de existir em 13/09/2026 — a aba **Estoque** daqui é o
 * único lugar do admin que vê, lança e cancela entrada.
 *
 * As abas separam por FREQUÊNCIA de uso, não por assunto:
 *
 * - **Dados** — o que o cadastro do dia a dia preenche e sem o que não salva,
 *   as fotos e, atrás de "Mais campos", os opcionais (até 04/10/2026 eram a aba
 *   **Opcionais**; ver `ProductGeneralTab`).
 * - **Estoque** — o histórico de entradas do produto e o lançamento rápido.
 * - **Vendas** — as saídas: cada venda que levou o produto (30/09/2026),
 *   penúltima, depois de Desempenho.
 *
 * O `<form>` envolve as três: o salvar do cabeçalho vale de qualquer aba, e
 * quem troca de aba com alterações pendentes não as perde.
 *
 * **Salvar grava e continua na tela; Avançar grava e troca de aba.** De
 * 06/09/2026 até 23/09/2026 o Salvar voltava para a listagem; o dono voltou
 * atrás porque quem salva quase sempre segue no mesmo cadastro (uma entrada, a
 * foto, o histórico), e sair é o botão de voltar. As modais são portais do
 * Radix, então ficam FORA do form — o formulário simplificado de entrada tem
 * `<form>` próprio e aninhar os dois seria HTML inválido.
 *
 * **Cadastro novo trava as abas até o primeiro salvamento.** Sem id não há
 * lote para lançar, venda, nota nem histórico, e a aba Estoque abriria só para
 * dizer "salve primeiro". Os opcionais, que moram na aba Dados, já valem no
 * cadastro novo: o salvar os grava junto. O Avançar da aba Dados salva e já
 * cai na aba Estoque, que é o fluxo de quem acabou de receber mercadoria nova.
 */
export function ProductDetailScreen({
  editor,
  initialTab,
  initialStockProductId,
  initialStockCount = false,
  onRequestClose,
  onDeleted,
  onSpotlight,
}: ProductDetailScreenProps) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const {
    isDirty,
    form,
    productEditor,
    variationDrafts,
    editingGroupId,
    // A colagem de imagem entra pelo MESMO alvo da galeria (variação ativa em
    // grupo com variações, produto simples quando não há). Com `setImages` ela
    // caía no estado do produto simples e era descartada em silêncio no grupo
    // com variações — ver `useProductEditor.galleryImages`.
    setGalleryImages,
    saving,
    handleSubmit,
    handleDeleteVariation,
    selectedGrades,
    applyGrades,
    purchaseContext,
    completePurchaseReceipt,
    syncFreshProduct,
    getStatusNumber,
  } = editor;
  // O "Último custo" do produto simples, para a pergunta da margem negativa. É a
  // mesma consulta (e o mesmo cache) do bloco de preço da aba Dados.
  const { data: produtoDoCusto } = useProductForEntry(form.hasVariations ? null : productEditor.id);
  /**
   * Preço abaixo do custo esperando a confirmação (22/10/2026): o que vai ficar
   * com margem negativa e se o salvar veio do Avançar, para seguir de aba depois.
   */
  const [prejuizo, setPrejuizo] = useState<{ itens: string[]; avancar: boolean } | null>(null);
  /**
   * Preço acima de R$ 30 esperando a confirmação de que é Uaus+ (29/11/2026, fim
   * do teto): o que passa de R$ 30, o maior preço (para o texto) e se o salvar
   * veio do Avançar.
   */
  const [acimaDe30, setAcimaDe30] = useState<{
    itens: string[];
    maiorPreco: number | null;
    avancar: boolean;
  } | null>(null);

  // O `initialTab` só vale na montagem: a tela desmonta ao fechar, então cada abertura
  // relê a aba. O grupo entra na chave porque a tela monta ainda na entrada da
  // listagem, e um produto abriria na aba em que o outro ficou.
  const [activeTab, setActiveTab] = useScreenState<string>(
    `products.detail.${editingGroupId}.tab`,
    initialTab ?? "dados",
  );
  const [validationErrors, setValidationErrors] = useState<Record<string, boolean>>({});
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [gradesModalOpen, setGradesModalOpen] = useState(false);
  const [variationToDelete, setVariationToDelete] = useState<VariationDraft | null>(null);
  // Código cuja piscada já terminou. É ESTE o estado, e não um `flashSuccess`
  // booleano: com o booleano, desligar a piscada exigia um `setState` síncrono
  // dentro do efeito — cascata de render que o lint recusa. Guardando o código,
  // a piscada é derivada, e o único `setState` acontece no fim do temporizador.
  const [flashedBarcode, setFlashedBarcode] = useState<string | null>(null);
  const [pickedStockProductId, setPickedStockProductId] = useState<number | null>(
    initialStockProductId ?? null,
  );
  // Pedido de uma vez só: consumido quando a contagem abre, para trocar de aba
  // e voltar não reabrir a modal de quem já corrigiu.
  const [pendingStockCount, setPendingStockCount] = useState(initialStockCount);

  const currentBarcode = productEditor.barcode || "";
  // O que a API vai GRAVAR a partir do que está no campo — é o que os avisos
  // embaixo dele explicam (inválido, faixa interna, gerado ao salvar).
  const barcodeInput = useMemo(() => resolveBarcodeInput(currentBarcode), [currentBarcode]);

  /**
   * O saldo das variações que formam o "Total do produto" da aba Estoque: as já
   * GRAVADAS (só elas têm saldo) e VENDÁVEIS — o mesmo total que o controle de
   * estoque pelo grupo julga (15/10/2026). A cor inativada com sobra na
   * prateleira não é estoque a repor, e somá-la faria a tela discordar do
   * relatório de estoque baixo.
   */
  const variationStocks = useMemo(
    () =>
      variationDrafts.flatMap((draft) => {
        const status = getStatusNumber(draft.status);
        const vendavel = status !== PRODUCT_STATUS.Inactive && status !== PRODUCT_STATUS.Draft;
        return draft.id && draft.id > 0 && vendavel ? [{ id: draft.id, stock: draft.stock }] : [];
      }),
    [variationDrafts, getStatusNumber],
  );
  const variationOptions = useMemo(
    () => opcoesDeVariacao(variationDrafts, form.productGroupName),
    [variationDrafts, form.productGroupName],
  );

  // A MAIS ANTIGA por padrão (menor id, a primeira da lista): num produto que
  // ganhou grade depois de existir, é ela que continua com o estoque e o
  // histórico — abrir a aba em qualquer outra faz o saldo parecer perdido.
  const defaultStockProductId = form.hasVariations
    ? (variationOptions[0]?.id ?? null)
    : (productEditor.id ?? null);

  // A escolha do operador só vale enquanto a variação existir: apagar a variação
  // aberta deixaria a aba consultando um produto que não está mais na lista.
  const stockProductId =
    pickedStockProductId !== null && variationOptions.some((o) => o.id === pickedStockProductId)
      ? pickedStockProductId
      : defaultStockProductId;

  const stockVariation = variationDrafts.find((draft) => draft.id === stockProductId);
  // Nome COMPOSTO: o `name` da variação é o do grupo, igual em todas. Sem o
  // colchete, a modal de entrada não diria QUAL variação está recebendo.
  const stockProductName = stockVariation
    ? nomeExibidoDaVariacao(form.productGroupName, stockVariation.values)
    : productEditor.name || form.productGroupName;
  const stockProductBarcode = (stockVariation?.barcode ?? productEditor.barcode) || null;

  const sitePrompt = useFirstPhotoSitePrompt({
    groupId: editingGroupId,
    imageCount: editor.galleryImages.length,
    isPublic: form.isPublic,
    onPublish: () => editor.setForm((current) => ({ ...current, isPublic: true })),
  });

  // Pisca a borda do campo enquanto o código bipado for EAN-13 de FÁBRICA. A
  // faixa que começa em 2 é a interna da loja: piscar "achou o código da
  // embalagem" nela seria mentira.
  //
  // O teste é no código RESOLVIDO, não no texto cru: com espaço à esquerda, o
  // `startsWith` do cru não reconhecia a faixa interna e piscava à toa.
  const flashSuccess =
    barcodeInput.kind === "factory" &&
    !barcodeInput.code.startsWith("2") &&
    flashedBarcode !== currentBarcode;

  useEffect(() => {
    if (!flashSuccess) return;

    const timer = setTimeout(() => setFlashedBarcode(currentBarcode), 800);
    return () => clearTimeout(timer);
  }, [flashSuccess, currentBarcode]);

  // Recarregar ou fechar a aba com alterações pendentes ganha o aviso nativo do
  // navegador — a confirmação bonita fica para os caminhos que a tela controla.
  useEffect(() => {
    if (!isDirty) return;

    const avisar = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [isDirty]);

  function fecharTela() {
    onRequestClose();
  }

  /** Aplica as grades e leva o operador até a tabela. */
  function aplicarGrades(grades: ProductGrade[]) {
    applyGrades(grades);
    setGradesModalOpen(false);
    setActiveTab("dados");

    setTimeout(() => {
      document.getElementById("variations-table-container")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 150);
  }

  /**
   * Valida e grava. Devolve `true` só quando o servidor confirmou — é o que o
   * Avançar espera para trocar de aba.
   */
  async function salvar(
    opcoes: { aceitaAcimaDe30?: boolean; aceitaPrejuizo?: boolean; avancar?: boolean } = {},
  ): Promise<boolean> {
    const { errors, firstErrorElementId } = validateProductForm({ form, productEditor, variationDrafts });
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      // Todo campo obrigatório mora na aba Dados. Focar um elemento de aba
      // fechada não faz nada, e o salvar pareceria simplesmente não responder.
      setActiveTab("dados");
      if (firstErrorElementId) {
        setTimeout(() => document.getElementById(firstErrorElementId)?.focus(), 50);
      }
      return false;
    }

    setValidationErrors({});

    // Sem teto desde 29/11/2026 (parede Uaus+): acima de R$ 30 a tela pergunta se
    // é Uaus+, contra erro de digitação. A API aceita.
    if (!opcoes.aceitaAcimaDe30) {
      const { itens, maiorPreco } = aboveCoreLineItems({ form, productEditor, variationDrafts });
      if (itens.length > 0) {
        setAcimaDe30({ itens, maiorPreco, avancar: opcoes.avancar ?? false });
        return false;
      }
    }

    // Preço abaixo do custo é permitido, mas pergunta antes de gravar.
    if (!opcoes.aceitaPrejuizo) {
      const custoSimples = resolveMarginBase(produtoDoCusto?.costPrice, purchaseContext)?.cost ?? null;
      const itens = belowCostItems({ form, productEditor, variationDrafts, simpleCost: custoSimples });
      if (itens.length > 0) {
        setPrejuizo({ itens, avancar: opcoes.avancar ?? false });
        return false;
      }
    }

    return handleSubmit();
  }

  async function handleLocalSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Só o submit DESTE formulário grava o produto.
    //
    // A aba Estoque abre uma modal com `<form>` próprio. Ela vai para um portal
    // do Radix, então no DOM está fora daqui — mas o React propaga eventos pela
    // ÁRVORE DE COMPONENTES, não pelo DOM, e o submit da modal chegava aqui
    // também. O efeito era mudo e caro: salvar a entrada de estoque gravava o
    // produto junto (PUT em ProductGroups e Products, com linha no histórico) e
    // fechava a tela por cima do lançamento. `e.preventDefault()` da modal não
    // ajuda — ele impede a navegação, não a propagação.
    if (e.target !== e.currentTarget) return;

    e.preventDefault();
    // Salvar grava e CONTINUA na tela (decisão do dono, 23/09/2026): quem salva
    // quase sempre segue no mesmo cadastro — uma entrada, a foto, o histórico.
    // Voltar para a listagem é o botão de voltar.
    await salvar();
  }

  /** Salva e, dando certo, vai para a próxima aba (ver `PROXIMA_ABA`). */
  async function avancar() {
    const gravou = await salvar({ avancar: true });
    if (!gravou) return;
    setActiveTab(PROXIMA_ABA[activeTab] ?? "dados");
  }

  /** "Gravar com margem negativa": grava e, se o pedido veio do Avançar, avança. */
  async function confirmarPrejuizo() {
    const pendente = prejuizo;
    // Pergunta já respondida com "Revisar o preço": o diálogo ainda fica na tela
    // durante a animação de saída, e um clique no botão de gravar nesse intervalo
    // gravaria o prejuízo que a pessoa acabou de recusar (smoke de 22/10/2026).
    if (pendente === null) return;
    setPrejuizo(null);
    // A pergunta do prejuízo vem depois da de R$ 30: chegar aqui é ter passado por ela.
    const gravou = await salvar({ aceitaAcimaDe30: true, aceitaPrejuizo: true });
    if (gravou && pendente?.avancar) setActiveTab(PROXIMA_ABA[activeTab] ?? "dados");
  }

  /** "Sim, é Uaus+": segue o salvar, que ainda pode perguntar do prejuízo. */
  async function confirmarAcimaDe30() {
    const pendente = acimaDe30;
    // Só com a pergunta de pé: o diálogo que fecha ainda aceita clique durante a
    // animação de saída (a mesma armadilha do prejuízo).
    if (pendente === null) return;
    setAcimaDe30(null);
    const gravou = await salvar({ aceitaAcimaDe30: true, avancar: pendente.avancar });
    if (gravou && pendente.avancar) setActiveTab(PROXIMA_ABA[activeTab] ?? "dados");
  }

  const perguntaAcimaDe30 = aboveCoreLineQuestion(acimaDe30?.maiorPreco ?? null);

  const cadastroNovo = editingGroupId === null;
  // A promoção que vale agora: o menu diz "Editar" ou "Cadastrar", e a etiqueta do cabeçalho a mostra.
  const activePromotion = useProductGroupPromotion(editingGroupId);
  const proximaAba = ROTULO_DA_ABA[PROXIMA_ABA[activeTab] ?? "dados"];

  /** "Corrigir estoque" do menu: a mesma contagem da aba Estoque, aberta de uma vez. */
  function corrigirEstoque() {
    setPendingStockCount(true);
    setActiveTab("estoque");
  }

  /**
   * "Cadastrar/Editar promoção" do menu: sai para a tela de Promoções. Com
   * alterações por salvar, recusa — sair levaria o que foi digitado junto.
   */
  function irParaPromocao() {
    if (editingGroupId === null) return;
    if (isDirty) {
      toast({
        title: "Há alterações não salvas",
        description: "Salve (ou cancele) antes de abrir a promoção, para não perdê-las.",
        variant: "warning",
      });
      return;
    }
    navigate(
      activePromotion
        ? promotionDetailPathname(activePromotion.id)
        : promotionCreateForProductPathname(editingGroupId, form.productGroupName),
    );
  }

  async function excluirProduto() {
    if (editingGroupId === null) return;
    if (await editor.handleDeleteProductGroup(editingGroupId)) onDeleted();
  }

  async function handlePaste(event: React.ClipboardEvent<HTMLFormElement>) {
    const files = collectPastedImageFiles(event.clipboardData?.items);
    if (files.length === 0) return;

    event.preventDefault();
    const result = await optimizePastedImages(files);

    if (result.optimized) {
      toast({
        title: "Imagens coladas otimizadas",
        description: `${(result.originalSize / 1024 / 1024).toFixed(2)}MB reduzido para ${(result.optimizedSize / 1024).toFixed(0)}KB (economizou ${Math.round((1 - result.optimizedSize / result.originalSize) * 100)}%)`,
      });
    }

    setGalleryImages((current) => [...current, ...result.images]);
  }

  return (
    <>
      <form
        onSubmit={handleLocalSubmit}
        onKeyDown={impedirEnvioPeloEnter}
        onPaste={handlePaste}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hover-elevate shrink-0 border border-border bg-card"
              onClick={fecharTela}
              aria-label="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              {/* Duas linhas e fonte menor no celular: o `truncate` de uma linha em
                  `text-3xl` mostrava ~13 letras do nome. */}
              <h1 className="line-clamp-2 break-words font-display text-xl font-bold text-foreground sm:line-clamp-1 sm:text-3xl">
                {form.productGroupName || "Novo Produto"}
              </h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {editingGroupId ? `ID #${editingGroupId}` : "Cadastro novo"}
                {/* O preço de tabela no produto simples; no grupo com variações cada uma tem o seu. */}
                <ProductPromotionBadge
                  productGroupId={editingGroupId}
                  price={form.hasVariations ? null : (productEditor.price ?? null)}
                />
                {purchaseContext && (
                  <span className="ml-2 rounded bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    A partir da compra #{purchaseContext.purchaseId} — salve e avance para lançar a entrada
                  </span>
                )}
              </p>
            </div>
            {/* O mesmo menu da listagem (20/12/2026). Cadastro novo não tem o que
                corrigir, excluir nem promover. */}
            {!cadastroNovo && (
              <ProductDetailMenu
                productName={form.productGroupName}
                activePromotionId={activePromotion?.id ?? null}
                onStockCount={corrigirEstoque}
                onHistory={() => setActiveTab("historico")}
                onPromotion={irParaPromocao}
                onSpotlight={
                  onSpotlight && editingGroupId !== null
                    ? (kind) => onSpotlight(editingGroupId, form.productGroupName, kind)
                    : undefined
                }
                onDelete={excluirProduto}
              />
            )}
          </div>

          {/* No celular os botões ficam só na barra presa ao pé da tela (abaixo).
              `shrink-0` no embrulho: o item da linha passou a ser ele, e sem a
              trava um nome comprido espremia os botões e o Avançar descia. */}
          <div data-testid="product-detail-top-actions" className="hidden shrink-0 sm:block">
            <ProductDetailActions
              saving={saving}
              onCancel={fecharTela}
              onAdvance={avancar}
              nextTabLabel={proximaAba}
            />
          </div>
        </div>

        {/* A última contagem do produto na conferência contínua, e o atalho
            para contá-lo agora (10/12/2026). */}
        <ProductStockCountBanner productGroupId={editingGroupId} />

        {/* O recado de quem comprou, para quem cadastra com a caixa na mão
            (22/10/2026) — o mesmo destaque do diálogo de recebimento. */}
        {purchaseContext?.receivingInstructions && (
          <div
            data-testid="product-purchase-instructions"
            className="flex items-start gap-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 px-3.5 py-3 text-sm leading-relaxed text-amber-800 dark:text-amber-200"
          >
            <MessageSquareWarning className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide">
                Instruções de recebimento da compra #{purchaseContext.purchaseId}
              </p>
              <p className="whitespace-pre-line break-words">{purchaseContext.receivingInstructions}</p>
            </div>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-wrap items-center gap-3">
            <TabsList>
              <TabsTrigger value="dados">Dados</TabsTrigger>
              <TabsTrigger value="estoque" disabled={cadastroNovo}>
                Estoque
              </TabsTrigger>
              <TabsTrigger value="desempenho" disabled={cadastroNovo}>
                Desempenho
              </TabsTrigger>
              {/* Penúltima, depois de Desempenho (pedido do dono, 30/09/2026). */}
              <TabsTrigger value="vendas" disabled={cadastroNovo}>
                Vendas
              </TabsTrigger>
              <TabsTrigger value="historico" disabled={cadastroNovo}>
                Histórico
              </TabsTrigger>
            </TabsList>
            {cadastroNovo && (
              <p className="text-xs text-muted-foreground">
                Salve o produto para liberar as outras abas — o Avançar já faz isso e abre a aba Estoque.
              </p>
            )}
          </div>

          <TabsContent value="dados" className="mt-4">
            <ProductNotesAlert editor={editor} />
            <ProductGeneralTab
              editor={editor}
              validationErrors={validationErrors}
              setValidationErrors={setValidationErrors}
              barcodeInput={barcodeInput}
              currentBarcode={currentBarcode}
              flashSuccess={flashSuccess}
              setSearchModalOpen={setSearchModalOpen}
              setVariationToDelete={setVariationToDelete}
              onOpenGradePicker={() => setGradesModalOpen(true)}
            />
          </TabsContent>

          <TabsContent value="estoque" className="mt-4">
            <ProductStockTab
              productId={stockProductId}
              productName={stockProductName}
              barcode={stockProductBarcode}
              variationOptions={variationOptions}
              variationStocks={variationStocks}
              onFreshProduct={syncFreshProduct}
              onSelectProduct={setPickedStockProductId}
              autoOpenStockCount={
                pendingStockCount &&
                stockProductId !== null &&
                (initialStockProductId == null || stockProductId === initialStockProductId)
              }
              onAutoOpenedStockCount={() => setPendingStockCount(false)}
              entryPrefill={
                purchaseContext
                  ? {
                      reference: `compra-${purchaseContext.purchaseId}`,
                      supplierId: purchaseContext.supplierId,
                      quantity: purchaseContext.quantity,
                      unitCost: purchaseContext.unitCost,
                      paidTotal: purchaseContext.paidTotal,
                      invoiceNumber: purchaseContext.invoiceNumber ?? undefined,
                      notes: `Recebimento da compra #${purchaseContext.purchaseId}`,
                    }
                  : null
              }
              onEntrySaved={(entryId) => {
                if (stockProductId !== null) void completePurchaseReceipt(stockProductId, entryId);
              }}
            />
          </TabsContent>

          {/* Montada só quando aberta: é uma consulta a mais por produto, e a
              maioria das aberturas do cadastro não passa por aqui. A variação é a
              mesma da aba Estoque — é ela que sai na venda. */}
          <TabsContent value="vendas" className="mt-4">
            {activeTab === "vendas" && (
              <ProductSalesTab
                productId={stockProductId}
                variationOptions={variationOptions}
                onSelectProduct={setPickedStockProductId}
              />
            )}
          </TabsContent>

          {/* Montada só quando a aba é aberta: a consulta é da apuração guardada,
              barata, mas não há por que pagá-la em toda abertura de produto. Usa
              o mesmo produto que a aba Estoque — é a VARIAÇÃO que tem nota. */}
          <TabsContent value="desempenho" className="mt-4">
            {activeTab === "desempenho" && stockProductId !== null && (
              <ProductPerformanceTab productId={stockProductId} />
            )}
          </TabsContent>

          {/* O mesmo histórico do menu da listagem, sem sair do cadastro. Refeito a
              cada vez que a aba abre: o que acabou de ser salvo aparece nele. */}
          <TabsContent value="historico" className="mt-4 space-y-4">
            {activeTab === "historico" && editingGroupId !== null && (
              <ProductHistoryTimeline productGroupId={editingGroupId} active />
            )}
          </TabsContent>
        </Tabs>

        {/* Repetidos no rodapé para o cadastro longo não obrigar a voltar ao topo.
            No celular a barra fica PRESA ao pé da tela (`sticky`), sempre à mão;
            o `-mx-3` cobre a margem do `<main>` para o conteúdo não aparecer
            pelas laterais quando passa por baixo dela. E `-bottom-3`/`-mb-3`,
            não `bottom-0`: o sticky mede o `bottom` a partir da borda interna do
            `p-3` de quem rola, e com zero a barra ficava 12px acima do pé. */}
        <div className="flex justify-end border-t border-border/40 pt-4 max-sm:sticky max-sm:-bottom-3 max-sm:z-20 max-sm:-mx-3 max-sm:-mb-3 max-sm:bg-background/95 max-sm:px-3 max-sm:pb-3 max-sm:pt-3 max-sm:backdrop-blur">
          <ProductDetailActions
            saving={saving}
            onCancel={fecharTela}
            onAdvance={avancar}
            nextTabLabel={proximaAba}
            className="max-sm:w-full max-sm:flex-nowrap max-sm:[&>button]:flex-1"
          />
        </div>
      </form>

      <ProductEditorDialogs
        variationToDelete={variationToDelete}
        setVariationToDelete={setVariationToDelete}
        onConfirmDeleteVariation={handleDeleteVariation}
        purchaseConflict={editor.purchaseConflict}
        onGoToConflictingPurchase={editor.goToConflictingPurchase}
        onDismissPurchaseConflict={editor.dismissPurchaseConflict}
        sitePrompt={sitePrompt}
      />

      <ConfirmDialog
        open={acimaDe30 !== null}
        onOpenChange={(aberto) => !aberto && setAcimaDe30(null)}
        title={perguntaAcimaDe30.title}
        details={
          acimaDe30 && (
            <ul className="list-disc pl-5 text-sm">
              {acimaDe30.itens.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )
        }
        description={perguntaAcimaDe30.description}
        confirmLabel={perguntaAcimaDe30.confirmLabel}
        cancelLabel={perguntaAcimaDe30.cancelLabel}
        onConfirm={confirmarAcimaDe30}
      />

      <ConfirmDialog
        open={prejuizo !== null}
        onOpenChange={(aberto) => !aberto && setPrejuizo(null)}
        title="Preço abaixo do custo"
        details={
          prejuizo && (
            <ul className="list-disc pl-5 text-sm">
              {prejuizo.itens.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )
        }
        description="O preço de venda fica abaixo do último custo — a margem é negativa e cada venda dá prejuízo. Gravar mesmo assim?"
        confirmLabel="Gravar com margem negativa"
        cancelLabel="Revisar o preço"
        destructive
        onConfirm={confirmarPrejuizo}
      />

      <VariationGradesModal
        open={gradesModalOpen}
        onOpenChange={setGradesModalOpen}
        selectedGrades={selectedGrades}
        variationCount={variationDrafts.length}
        onConfirm={aplicarGrades}
      />

      <ProductWebImageSearch editor={editor} open={searchModalOpen} onOpenChange={setSearchModalOpen} />
    </>
  );
}
