import type {
  EnumValue,
  GradeTypeCode,
  StockControlDisabledReason,
  StockForecastStatus,
} from "@workspace/api-client-react";
import type { ShelfPrice } from "@workspace/core";
import type { StockControlChoice } from "./lib/stockControlChoice";

/** Imagem já associada ao produto representante da linha. */
export type ProductTableRowImage = {
  /** Id da ASSOCIAÇÃO (`ProductImage`), não do arquivo. */
  associationId: number;
  /**
   * Datas da associação. Não aparecem em lugar nenhum da tela — existem porque a
   * troca da imagem principal precisa remontar `ProductImageDto` para o
   * `syncProductImages`, e fabricar data ali seria inventar dado.
   */
  createdAt: string;
  updatedAt: string | null;
  imageId: number;
  displayOrder: number;
  image: {
    id: number;
    name: string;
    url: string;
  };
};

/**
 * Uma LINHA da tabela de produtos, do jeito que a tela usa.
 *
 * Substitui o `EnrichedProduct` nesta tela. O `EnrichedProduct` é
 * `ProductDto & { productGroup, category, department, tags, images }` com os DTOs
 * COMPLETOS — e o endereço agregado devolve só o que a linha mostra. Montar os
 * DTOs completos a partir dele exigiria inventar `productCount`, `isPublic`,
 * `uuid`, `type` e `version`; campo inventado com cara de campo real é a próxima
 * armadilha, não uma conveniência de tipagem.
 *
 * Os nomes do GRUPO e do PRODUTO vivem em campos separados de propósito — ver
 * {@link ProductTableRow.name} e {@link ProductTableRow.productName}.
 */
export type ProductTableRow = {
  /**
   * Id do PRODUTO representante. **Zero quando o grupo ainda não tem produto
   * ativo** — o grupo é criado antes do primeiro produto, e a linha aparece
   * mesmo assim para o cadastro recém-começado não sumir da listagem.
   */
  id: number;
  productGroupId: number;
  /**
   * Nome EXIBIDO na tabela: o do grupo. É o que o usuário reconhece; o produto
   * representante pode se chamar "Caneca 300ml" dentro do grupo "Caneca".
   */
  name: string;
  /**
   * Nome verdadeiro do produto representante.
   *
   * A edição rápida de preço faz PUT no produto e tem que devolver ESTE nome.
   * Mandar {@link ProductTableRow.name} renomearia o produto silenciosamente, com
   * registro no histórico — e o nome errado vazaria para o cupom e para o PDV.
   */
  productName: string;
  description: string | null;
  barcode: string;
  price: number;
  /**
   * O preço da linha como a tela o desenha, com a promoção que vale agora
   * (05/10/2026). Ausente = o de tabela, sem promoção. `price` continua o de
   * TABELA: é ele que a edição rápida grava.
   */
  shelf?: ShelfPrice;
  /**
   * A promoção que vale agora para o grupo (20/12/2026): com ela o menu da linha
   * diz "Editar promoção" e abre a dela; sem, "Cadastrar promoção".
   */
  activePromotionId?: number | null;
  costPrice: number;
  stock: number;
  minStock: number;
  /** Enum ProductStatus — pode vir como número ou nome; leia com `enumCode`. */
  status: EnumValue;
  /**
   * As marcas da coluna de estoque (04/10/2026) — ver `ProductStockCell`. Na
   * linha do grupo, valem se qualquer variação estiver assim.
   */
  atMinimumStock?: boolean;
  needsRestock?: boolean;
  purchaseInTransit?: boolean;
  /**
   * Compra nos últimos 7 dias, sem ser novidade (04/11/2026): o menu da linha
   * oferece o "Banner de reposição". A régua é do servidor, a mesma do banner.
   */
  isRecentRestock?: boolean;
  /**
   * Em dia na conferência contínua (10/12/2026): a contagem que vence primeiro
   * entre as variações com saldo. Ausente quando o produto não está em dia.
   */
  stockCountedAt?: string;
  /** Produtos ativos do grupo. Grupo sem variações tem 1. */
  variationCount: number;
  /**
   * As variações do grupo, da mais antiga para a mais nova. **Vazia em grupo sem
   * variações.**
   *
   * É o que a linha mostra quando o operador clica em "VARIAÇÕES": vem na mesma
   * resposta da tabela, então abrir e fechar não vai ao servidor.
   */
  variations: ProductTableRowVariation[];
  productGroup: {
    id: number;
    name: string;
    description: string | null;
    hasVariations: boolean;
    /** "Controlar estoque por variação" (15/10/2026). */
    stockPerVariation: boolean;
    showOnSite: boolean;
    /** Observação de uso interno — nunca aparece no site nem no PDV. */
    notes: string | null;
  };
  category: { id: number; name: string };
  department: { id: number; name: string };
  tags: Array<{ id: number; name: string; color: string }>;
  /** Em ordem de exibição; a primeira é a principal. */
  images: ProductTableRowImage[];
};

/**
 * Uma variação do grupo, do jeito que a linha aberta da tabela a mostra.
 *
 * Departamento vem da linha de cima (é do GRUPO, igual em todas as variações).
 * Categoria e etiqueta ficaram de fora da lista aberta por decisão do dono
 * (12/09/2026): a categoria repetiria a da linha e a etiqueta quase nunca
 * distingue uma variação da outra.
 */
export type ProductTableRowVariation = {
  id: number;
  /** Nome COMPOSTO — "CUECA INFANTIL CORES [G, SLIP]" —, montado pelo servidor. */
  name: string;
  price: number;
  /**
   * O preço como a tela o desenha, com a promoção que vale agora (05/10/2026).
   * Ausente = o de tabela, sem promoção.
   */
  shelf?: ShelfPrice;
  stock: number;
  /** Enum ProductStatus — pode vir como número ou nome; leia com `enumCode`. */
  status: EnumValue;
  /** As marcas da coluna de estoque desta variação — ver `ProductStockCell`. */
  atMinimumStock?: boolean;
  needsRestock?: boolean;
  purchaseInTransit?: boolean;
};

/**
 * A compra que originou um cadastro de produto NOVO (`/produtos?compra=<id>`).
 *
 * Vive no editor enquanto a tela está aberta: é o que faz a aba Estoque abrir
 * a entrada já preenchida depois do primeiro salvamento e, gravada a entrada,
 * fechar a compra (`mark-received`) vinculando produto e entrada.
 */
export type PurchaseContext = {
  purchaseId: number;
  supplierId: number;
  quantity: number;
  /** Custo unitário FINAL da compra — o que a entrada grava. */
  unitCost: number;
  /** Total final da compra, para a entrada conferir se fecha (26/12/2026). */
  paidTotal: number;
  productName: string;
  /** Nº da nota digitado na compra (24/09/2026), que a entrada recebe pronto. */
  invoiceNumber: string | null;
  /**
   * Instruções de recebimento da compra (22/10/2026): o recado de quem comprou
   * para quem está cadastrando com a caixa na mão. A tela o mostra em destaque.
   */
  receivingInstructions: string | null;
};

/**
 * Represents the main/parent product group form values.
 * In a variation setup, these fields apply to all variations under the group.
 */
export type ProductGroupForm = {
  /** ID do departamento escolhido. */
  departmentId: string;
  /** Selected category ID */
  categoryId: string;
  /** Name of the product group (e.g. "T-shirt Basic") */
  productGroupName: string;
  /** Short description of the product group */
  description: string;
  /** Whether the product group has active variations/SKUs */
  hasVariations: boolean;
  /**
   * "Controlar estoque por variação" (15/10/2026). Ausente vale desligado: o
   * controle de estoque julga o produto pelo total das variações.
   */
  stockPerVariation?: boolean;
  /** Visibility status: true to display publically on the site */
  isPublic: boolean;
  /** Internal-use note. Never shown on the storefront or the PDV. */
  notes: string;
  /**
   * O interruptor "Controlar estoque", quando a pessoa mexeu nele NESTA tela.
   * Ausente, o salvar não manda o controle e o servidor mantém o gravado
   * (`lib/stockControlChoice.ts`).
   */
  stockControl?: StockControlChoice | null;
};

/**
 * Represents the core editor form state for a single product/SKU.
 * For simple products, this represents the product itself.
 */
export type ProductEditorForm = {
  /** Database ID, null for unsaved new products */
  id: number | null;
  /** Product/SKU display name */
  name: string;
  /** Optional SKU-specific description */
  description?: string;
  /** Sales price in Brazilian Reais (R$) */
  price: number;
  /**
   * O último preço que veio do servidor. Enquanto `price` for igual a ele, ninguém
   * mexeu no campo e o salvar não o regrava (`lib/serverPrice.ts`). Ausente no
   * cadastro e na variação que ainda não foram gravados.
   */
  savedPrice?: number;
  /** Current stock quantity (usually read-only or adjusted via entries) */
  stock: number;
  /** Mínimo PRÓPRIO; zero é "usa o padrão da loja". */
  minStock: number;
  /** Chave do controle de estoque, como o servidor a tem. Ausente vale ligado. */
  stockControlEnabled?: boolean;
  /** Por que o controle foi desligado. */
  stockControlDisabledReason?: StockControlDisabledReason | null;
  /** Classificação da rotina diária (Controlado, Giro baixo, Novo). */
  forecastStatus?: StockForecastStatus | null;
  /** Mediana das vendas por mês nos meses observados. */
  monthlySalesMedian?: number | null;
  /** Status option ID (e.g. "Ativo", "Inativo") */
  status: string;
  /** Associated tag/label IDs */
  tagIds: number[];
  /** Optional EAN-8/EAN-13 barcode value */
  barcode?: string;
  /**
   * O cadastro já vendeu: o código de barras fica travado (fase 4, 14/10/2026 —
   * código com venda não se troca; é ele que está nos cupons e nas etiquetas).
   * Ausente quando a leitura não trouxe a informação: aí quem recusa é a API.
   */
  hasSales?: boolean;
};

/**
 * Represents an image loaded or selected in the local frontend state.
 */
export type LocalImage = {
  /** Database ID if already uploaded to the catalog */
  imageId?: number;
  /** Database association ID linking this image to the specific product */
  associationId?: number;
  /** Short file name */
  name: string;
  /** Local blob URL (for previews of selected files) or CDN public URL */
  url: string;
  /** Original File instance (if selected from disk and pending API upload) */
  file?: File;
};

/**
 * O "Exibir no site" e a galeria como o servidor os tinha quando o cadastro
 * abriu, ou no último salvar — ver `useProductEditor.savedBaseline`.
 */
export type SavedBaseline = {
  showOnSite: boolean;
  /** "Controlar estoque por variação" como o servidor o tinha; ausente, desligado. */
  stockPerVariation?: boolean;
  /** Ids do catálogo de imagens, na ordem da galeria. */
  imageIds: number[];
};

/**
 * Estrutura de dynamic variation draft row in the editor table.
 */
export type VariationDraft = ProductEditorForm & {
  /** Local unique row key (e.g., `temp-123` or `product-456`) */
  key: string;
  /** Specific images associated with this variation/SKU */
  images: LocalImage[];
  /** True if this variation can be deleted (e.g., has no stock or transaction history) */
  canDelete: boolean;
  /**
   * Último custo da variação gravada, para o salvar perguntar antes de gravar
   * preço abaixo dele (margem negativa, 22/10/2026). Ausente na variação nova.
   */
  costPrice?: number;
  /**
   * Valores de grade desta variação, na ordem de exibição.
   *
   * São eles que dão nome à variação: o `name` guarda o nome do GRUPO, igual
   * para todas, e o que a tela e a venda mostram é o composto
   * "NOME [VALOR1, VALOR2]". Duas variações do mesmo grupo não podem ter a
   * mesma combinação — é o que a validação do salvamento cobra.
   */
  values: VariationValue[];
};

/**
 * Valor de grade que identifica uma variação: "Cor = AZUL".
 *
 * Substituiu o `variantMap` (grade -> id da opção do catálogo global) quando o
 * catálogo de grades foi removido, em 30/08/2026. A opção deixou de ter id
 * porque deixou de existir fora do produto.
 */
export type VariationValue = {
  gradeType: GradeTypeCode;
  value: string;
};

/**
 * Uma grade escolhida para o produto e os valores dela NESTE produto.
 *
 * É o que a modal de variações edita. Os valores não saem de catálogo nenhum:
 * "Cor" pode ter duas opções aqui e cinco no produto vizinho, e é justamente
 * isso que o desenho antigo — catálogo global com CRUD — não permitia sem
 * cadastrar uma grade por combinação.
 */
export type ProductGrade = {
  type: GradeTypeCode;
  /** Na ordem em que o operador digitou; é ela que ordena a matriz. */
  values: string[];
};

/**
 * O tipo do banner de destaque que o menu da linha pede (04/11/2026). É o mesmo
 * `SpotlightKind` do catálogo, repetido aqui porque uma feature não importa da
 * outra: quem liga os dois é a página.
 */
export type SpotlightBannerKind = "offer" | "new" | "restock";
