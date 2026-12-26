export type QueryKey = readonly unknown[];

export interface TokenDto {
  type: string;
  value: string;
  expiration: string;
}

export interface UserDto {
  id: number;
  createdAt: string;
  /** Omitido pelo servidor enquanto o cadastro nunca foi alterado. */
  updatedAt?: string | null;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  /**
   * Enum UserStatus — chega como NOME (`"Pending"`). Normalize com `enumCode` e
   * `USER_STATUS`. `Pending` significa "ainda usa a senha do primeiro acesso".
   */
  status: EnumValue;
}

export interface UserListDto {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  /**
   * Enum UserStatus — pode vir como número ou nome; use `enumCode`.
   *
   * Declarar `number` aqui já custou uma tela. O backend registra
   * `JsonStringEnumConverter`, então a API manda `"Pending"`, e a modal de
   * edição de usuário procurava essa opção num `<Select>` cujos valores são
   * `"1"`, `"2"`... — o campo Status abria em branco, sem erro nenhum no console.
   */
  status: EnumValue;
}

export interface AuthenticatedUserDto {
  user: UserDto;
  token: TokenDto;
}

/**
 * Resposta da troca de senha: o usuário atualizado, com o token novo da sessão.
 *
 * A troca derruba todo token emitido antes dela — inclusive o do aparelho que
 * trocou —, e é este que mantém a pessoa dentro. Opcional porque um backend
 * anterior a 03/10/2026 devolve só o usuário; lá o token em uso segue valendo.
 */
export interface PasswordChangedDto extends UserDto {
  token?: TokenDto;
}

/**
 * Resposta do cadastro e do reset de senha.
 *
 * A senha de primeiro acesso vem do servidor porque quem a informa ao operador é
 * o administrador que acabou de fazer a operação. Repeti-la em código na tela
 * faria o admin passar adiante uma senha errada no dia em que a
 * `System:DefaultPassword` mudasse no appsettings — sem erro que denunciasse.
 */
export interface UserFirstAccessDto {
  user: UserDto;
  /** Senha do primeiro acesso. O usuário é obrigado a trocá-la para virar Ativo. */
  firstAccessPassword: string;
}

export interface EnumOptionDto {
  id: number;
  value: string;
  name: string;
  allowSelect: boolean;
}

export interface PaginationDto {
  page: number;
  size: number;
  filteredItems: number;
}

export interface BackendPagedResult<T> {
  items: T[];
  pagination: PaginationDto;
}

export interface UiPagedResult<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * A API serializa enums pelo nome do membro em C# ("Paid", "Active"), mas os
 * filtros e os selects trabalham com o código numérico. Estes mapas e o helper
 * `enumCode` normalizam os dois formatos.
 */
export type EnumValue = number | string | null | undefined;

export const PAYMENT_STATUS = {
  None: 0,
  Pending: 1,
  Paid: 2,
  PartiallyPaid: 3,
  Overdue: 4,
  Cancelled: 5,
} as const;

export const PRODUCT_STATUS = {
  None: 0,
  Draft: 1,
  Active: 2,
  OutOfStock: 3,
  Inactive: 4,
} as const;

/**
 * Origem de uma entrada de estoque: nota de compra ou ajuste manual.
 *
 * O ajuste manual (edição inline de estoque na tabela de produtos) também cria
 * uma `PurchaseEntry` no backend — sem este enum as duas apareciam idênticas
 * nas listagens, distinguíveis só pelo "AJUSTE_MANUAL" no campo da NF.
 */
export const PURCHASE_ENTRY_TYPE = {
  Purchase: 1,
  ManualAdjustment: 2,
} as const;

/**
 * Situação de uma COMPRA (pedido a fornecedor, `/Purchases`). Pendente →
 * A caminho → Lançado; o último só nasce do recebimento.
 */
export const PURCHASE_STATUS = {
  None: 0,
  Pending: 1,
  InTransit: 2,
  Received: 3,
} as const;

/**
 * Tag de escassez que a vitrine mostra num card ou no detalhe.
 *
 * Quem resolve é o BACKEND, a partir do saldo somado do grupo e do limiar
 * configurado no admin; o site só pinta o rótulo. A quantidade só chega ao
 * visitante de 1 a 3 (`availableQuantity`, 19/12/2026); acima disso, nunca.
 */
export const STOREFRONT_STOCK_BADGE = {
  None: 0,
  LastUnits: 1,
  LastUnit: 2,
  /** Nenhuma unidade: o produto fica no site, com a marca d'água e sem reserva. */
  OutOfStock: 3,
} as const;

export const USER_STATUS = {
  None: 0,
  Pending: 1,
  Active: 2,
  Bloqued: 3,
  Inactive: 4,
} as const;

/**
 * Código do status no que é ENVIADO ao servidor.
 *
 * Na resposta o campo é `EnumValue` (o backend serializa enum pelo nome) e se
 * lê com `enumCode`; no payload o tipo é fechado, pelo mesmo motivo do
 * `CouponDiscountTypeCode`: `status: 7` só apareceria como 400 no salvamento.
 */
export type UserStatusCode = (typeof USER_STATUS)[keyof typeof USER_STATUS];

export const SUPPLIER_STATUS = {
  None: 0,
  Active: 1,
  Inactive: 2,
} as const;

/** Código do status do fornecedor no que é ENVIADO — mesmo motivo do `UserStatusCode`. */
export type SupplierStatusCode = (typeof SUPPLIER_STATUS)[keyof typeof SUPPLIER_STATUS];

/**
 * Como o cupom calcula o abatimento (enum `CouponDiscountType` do backend).
 *
 * `None` é o zero do `smallint` e existe para que a omissão não vire um tipo
 * válido: cupom gravado sem tipo é cadastro errado, não "percentual de 0%". O
 * backend recusa `None` tanto no cadastro quanto no payload da venda.
 *
 * A base do cálculo é sempre o subtotal dos itens MENOS o desconto global — o
 * encadeamento é item → global → cupom, com arredondamento a cada etapa. Quem
 * calcula é `computeDiscount` do `@workspace/core`; o servidor audita.
 */
export const COUPON_DISCOUNT_TYPE = {
  None: 0,
  /** Percentual sobre a base, de 1 a 100. */
  Percentage: 1,
  /** Valor fixo em reais, limitado à base (pode zerar a venda, nunca torná-la negativa). */
  Amount: 2,
} as const;

/**
 * Código do tipo de desconto no que é ENVIADO ao servidor.
 *
 * Nas respostas o campo é `EnumValue` (o backend serializa enum pelo nome, com
 * `JsonStringEnumConverter`) e se lê com `enumCode`. Nos payloads o tipo é este,
 * fechado nos três códigos: um `number` solto deixaria passar `discountType: 7`,
 * que só apareceria como 400 no salvamento.
 */
export type CouponDiscountTypeCode = (typeof COUPON_DISCOUNT_TYPE)[keyof typeof COUPON_DISCOUNT_TYPE];

/** Rótulos dos tipos de desconto, para tabela, select e comprovante. */
export const COUPON_DISCOUNT_TYPE_LABEL: Record<number, string> = {
  [COUPON_DISCOUNT_TYPE.Percentage]: "Percentual",
  [COUPON_DISCOUNT_TYPE.Amount]: "Valor fixo",
};

/**
 * Tipos que o administrador pode escolher no formulário.
 *
 * `None` fica de fora: ele existe só para o zero do banco não virar tipo válido.
 */
export const SELECTABLE_COUPON_DISCOUNT_TYPES = [
  COUPON_DISCOUNT_TYPE.Percentage,
  COUPON_DISCOUNT_TYPE.Amount,
] as const;

/**
 * Tamanho mínimo da nova senha.
 *
 * Espelha o `ChangePasswordRequest.TamanhoMinimo` do backend. Existe no cliente
 * só para o formulário avisar antes de enviar; quem recusa de verdade é o
 * servidor. Se os dois números divergirem, o sintoma é uma senha aceita pela
 * tela e recusada pela API — mudou lá, mude aqui.
 */
export const SENHA_TAMANHO_MINIMO = 6;

/**
 * O usuário ainda precisa trocar a senha do primeiro acesso?
 *
 * `Pending` é o estado de quem nunca trocou a senha — e a senha que ele usa é a
 * padrão do sistema, gravada no appsettings e idêntica para todos os cadastros.
 * Quem está assim autentica (senão não teria como estrear a conta), mas não deve
 * chegar a nenhuma outra tela antes de trocar.
 *
 * Mora aqui, ao lado de `USER_STATUS` e `enumCode`, porque **admin e PDV têm que
 * responder isto igual**. Cada app decidindo por conta própria é o caminho para
 * o PDV liberar o caixa a quem o admin ainda considera pendente.
 */
export function precisaTrocarSenha(status: EnumValue): boolean {
  return enumCode(status, USER_STATUS) === USER_STATUS.Pending;
}

/** Converte o valor de um enum vindo da API (número ou nome) para o código numérico. */
export function enumCode(value: EnumValue, names: Record<string, number>): number {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return 0;
  if (value in names) return names[value];
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Perfil opcional do cliente (01/10/2026), enums do backend. Em todos, o zero é
 * "não informado" e é resposta válida: o operador nem sempre pergunta.
 */
export const CUSTOMER_GENDER = { NotInformed: 0, Female: 1, Male: 2 } as const;
export type CustomerGenderCode = (typeof CUSTOMER_GENDER)[keyof typeof CUSTOMER_GENDER];
export const CUSTOMER_GENDER_LABEL: Record<number, string> = {
  0: "Não informado",
  1: "Feminino",
  2: "Masculino",
};

/** Faixa de idade. Com a data de nascimento, o servidor a calcula dela. */
export const CUSTOMER_AGE_RANGE = {
  NotInformed: 0,
  UpTo17: 1,
  From18To24: 2,
  From25To34: 3,
  From35To44: 4,
  From45To59: 5,
  From60: 6,
} as const;
export type CustomerAgeRangeCode = (typeof CUSTOMER_AGE_RANGE)[keyof typeof CUSTOMER_AGE_RANGE];
export const CUSTOMER_AGE_RANGE_LABEL: Record<number, string> = {
  0: "Não informada",
  1: "Até 17",
  2: "18–24",
  3: "25–34",
  4: "35–44",
  5: "45–59",
  6: "60+",
};

/**
 * Idade aparente do cliente não identificado, marcada de olho pelo operador na
 * tela de encerramento (06/12/2026). Quatro faixas largas, e não as seis do
 * cadastro: de olho, ninguém distingue 24 de 26 anos. O relatório soma as do
 * cadastro nestas para pôr os dois lado a lado.
 */
export const OBSERVED_AGE_RANGE = {
  NotObserved: 0,
  UpTo17: 1,
  From18To34: 2,
  From35To59: 3,
  From60: 4,
} as const;
export type ObservedAgeRangeCode = (typeof OBSERVED_AGE_RANGE)[keyof typeof OBSERVED_AGE_RANGE];
export const OBSERVED_AGE_RANGE_LABEL: Record<number, string> = {
  0: "Não observada",
  1: "Até 17",
  2: "18–34",
  3: "35–59",
  4: "60+",
};

/** Como o cliente conheceu a loja: a lista que o dono escolheu. */
export const CUSTOMER_ACQUISITION_CHANNEL = {
  NotInformed: 0,
  Instagram: 1,
  WhatsApp: 2,
  Referral: 3,
  WalkIn: 4,
  Flyer: 5,
  SoundCar: 6,
  Website: 7,
  Other: 8,
} as const;
export type CustomerAcquisitionChannelCode =
  (typeof CUSTOMER_ACQUISITION_CHANNEL)[keyof typeof CUSTOMER_ACQUISITION_CHANNEL];
export const CUSTOMER_ACQUISITION_CHANNEL_LABEL: Record<number, string> = {
  0: "Não informado",
  1: "Instagram",
  2: "WhatsApp",
  3: "Indicação",
  4: "Passando na frente",
  5: "Panfleto",
  6: "Carro de som",
  7: "Site",
  8: "Outro",
};

/** Onde o cadastro nasceu. Gravado na criação e nunca alterado. */
export const CUSTOMER_REGISTRATION_SOURCE = { Unknown: 0, Admin: 1, Pdv: 2 } as const;
export type CustomerRegistrationSourceCode =
  (typeof CUSTOMER_REGISTRATION_SOURCE)[keyof typeof CUSTOMER_REGISTRATION_SOURCE];

export interface CustomerDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  /** Livre: apelido ou primeiro nome serve ("Ana do salão"). */
  name: string;
  email: string | null;
  /** DDD + número, só dígitos (máscara com `formatPhone`). Único entre os clientes. */
  phone: string | null;
  /** CPF, só os 11 dígitos (máscara com `formatCpf`). Único entre os clientes. */
  document: string | null;
  address: string | null;
  /**
   * Os campos de perfil são opcionais aqui por segurança de versão: um backend
   * anterior a 01/10/2026 responde sem eles. O backend atual omite os nulos
   * (`WhenWritingNull`), então leia com `?? null` / `enumCode`.
   */
  gender?: EnumValue;
  ageRange?: EnumValue;
  acquisitionChannel?: EnumValue;
  city?: string | null;
  /** `yyyy-MM-dd`. */
  birthDate?: string | null;
  notes?: string | null;
  registrationSource?: EnumValue;
}

/**
 * Cliente com o consolidado de compras já somado pelo servidor
 * (`GET /Customers/summary`).
 *
 * Existe porque a tela de clientes calculava isso baixando a tabela de vendas
 * INTEIRA no navegador. Catálogo estabiliza em centenas de linhas; venda não
 * estabiliza nunca — a varredura crescia para sempre e `fetchAllPages` lança ao
 * passar de 20 mil itens, então a tela tinha prazo de validade.
 */
export interface CustomerSummaryDto extends CustomerDto {
  /** Soma de `total` das vendas do cliente, já líquida de desconto e cupom. */
  totalPurchased: number;
  purchaseCount: number;
  /** Nulo para quem nunca comprou — distinto de "comprou hoje". */
  lastPurchaseAt?: string | null;
  /**
   * Carimbos do cartão fidelidade aberto e válido, para a coluna "Cartão"
   * (ex.: 3 de 10). Ausentes para quem não tem cartão aberto (01/10/2026).
   */
  loyaltyStamps?: number | null;
  loyaltyStampsRequired?: number | null;
}

export interface DepartmentDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  name: string;
  description: string | null;
}

export interface CategoryDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  departmentId: number;
  name: string;
  description: string | null;
  /** Produtos ativos vinculados à categoria, contados pela própria listagem. */
  productCount: number;
}

export interface ProductHistoryDto {
  id: number;
  createdAt: string;
  createdBy: string | null;
  userId: number | null;
  userFirstName: string | null;
  userLastName: string | null;
  type: number;
  description: string;
}

export interface ProductGroupDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  categoryId: number;
  name: string;
  description: string | null;
  hasVariations: boolean;
  /**
   * "Controlar estoque por variação" (15/10/2026). Desligada — o padrão —, o
   * controle de estoque julga o produto pelo total das variações.
   */
  stockPerVariation: boolean;
  /** Visibilidade pública do grupo (campo ShowOnSite do backend). */
  showOnSite: boolean;
  /** Observação de uso interno — nunca aparece no site nem no PDV. */
  notes?: string | null;
  canDelete: boolean;
  productHistories?: ProductHistoryDto[];
}

export interface PaymentMethodInstallmentDto {
  id: number;
  paymentMethodId: number;
  installmentNumber: number;
  feePercentage: number;
  isActive: boolean;
}

export interface PaymentMethodDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  name: string;
  isActive: boolean;
  installments: PaymentMethodInstallmentDto[];
}

/** Sessão de caixa do PDV. */
export interface CashRegisterSessionDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  userId: number;
  userName?: string | null;
  openedAt: string;
  openingBalance: number;
  openingNotes: string | null;
  closedAt: string | null;
  closedByUserId: number | null;
  closedByUserName?: string | null;
  countedAmount: number | null;
  expectedAmount: number | null;
  difference: number | null;
  closingNotes: string | null;
  /** 1 = Aberto, 2 = Fechado */
  status: number;
  summary?: CashRegisterSessionSummaryDto | null;
}

export interface CashRegisterSessionSummaryDto {
  salesCount: number;
  cancelledSalesCount: number;
  revenue: number;
  /**
   * Tudo o que foi abatido nas vendas efetivadas: o desconto do cabeçalho (cupom
   * incluído) mais o desconto de item, unitário × quantidade. O backend passou a
   * somar o item em 02/09/2026 — antes o turno que remarcou produto saía com
   * "Descontos R$ 0,00".
   */
  discounts: number;
  itemsCount: number;
  cashAmount: number;
  nonCashAmount: number;
  /** Devolvido a clientes durante o turno, em qualquer forma (22/12/2026). */
  refundedAmount?: number;
  /** A parte devolvida em espécie, que saiu da gaveta. */
  refundedCashAmount?: number;
  /** Fundo de troco + recebido em espécie − devolvido em espécie. */
  expectedCashAmount: number;
  byPaymentMethod: Array<{
    paymentMethodId: number;
    paymentMethodName: string;
    count: number;
    amount: number;
  }>;
}

export const CASH_REGISTER_SESSION_OPEN = 1;
export const CASH_REGISTER_SESSION_CLOSED = 2;

/** Forma de pagamento "Dinheiro" — a única que entra na conferência da gaveta. */
export const CASH_PAYMENT_METHOD_ID = 1;

export interface CreatePaymentMethodInstallmentRequest {
  installmentNumber: number;
  feePercentage: number;
  isActive?: boolean;
}

export interface CreatePaymentMethodRequest {
  name: string;
  isActive?: boolean;
  installments?: CreatePaymentMethodInstallmentRequest[];
}

export interface UpdatePaymentMethodInstallmentRequest {
  id?: number;
  installmentNumber: number;
  feePercentage: number;
  isActive?: boolean;
}

export interface UpdatePaymentMethodRequest {
  id: number;
  name: string;
  isActive?: boolean;
  installments?: UpdatePaymentMethodInstallmentRequest[];
}

/**
 * Por que o controle de estoque de um produto foi desligado (29/09/2026). O
 * backend serializa o enum pelo NOME. `EndOfLine` religa o controle sozinho
 * quando entra mercadoria do produto. `PoorPerformance` (04/10/2026) só a
 * rotina diária grava — nota de reposição abaixo do corte das Configurações —
 * e também religa sozinho com a entrada de compra; não vai no seletor.
 * `PlanTrip` (14/10/2026) é o produto de atacado ou varejo que só se repõe com
 * viagem: a entrada de compra pequena desses fornecedores o grava sozinha, e
 * também se escolhe à mão. Fica na Lista de Compras quando tem boa saída.
 */
export type StockControlDisabledReason =
  "EndOfLine" | "InternalUse" | "Seasonal" | "Other" | "PoorPerformance" | "PlanTrip";

/**
 * Como a rotina diária classificou o produto: `Controlled` vende o bastante
 * para ser acompanhado; `LowTurnover` vende menos de 1 por mês (mediana) e sai
 * do relatório de estoque baixo sozinho; `New` tem menos de um mês de casa.
 */
export type StockForecastStatus = "Controlled" | "LowTurnover" | "New";

export interface ProductDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  productGroupId: number;
  name: string;
  description: string | null;
  barcode: string;
  price: number;
  costPrice: number;
  stock: number;
  /** Mínimo PRÓPRIO; zero é "usa o padrão da loja" (`CompanySettingsDto.defaultMinStock`). */
  minStock: number;
  /**
   * A chave do controle de estoque. Ligada por padrão. Opcional por segurança
   * de versão: ausente, trate como ligada.
   */
  stockControlEnabled?: boolean;
  /** Por que o controle foi desligado. Omitido com o controle ligado. */
  stockControlDisabledReason?: StockControlDisabledReason | null;
  /** Classificação da rotina diária. Omitida até a primeira rodada depois do cadastro. */
  forecastStatus?: StockForecastStatus | null;
  /** Mediana das vendas por mês. Omitida no produto novo. */
  monthlySalesMedian?: number | null;
  /** Unidades por dia previstas pela rotina diária. */
  dailyDemand?: number | null;
  /**
   * Quantidade da última entrada de COMPRA (04/10/2026) — o "comprei 3" que
   * ajuda a escolher o estoque mínimo. Só no `GET /Products/{id}`; omitida sem
   * compra.
   */
  lastPurchaseQuantity?: number | null;
  /** Data dessa entrada. Omitida sem compra. */
  lastPurchaseDate?: string | null;
  /** Enum ProductStatus — pode vir como número ou nome; use `enumCode`. */
  status: EnumValue;
  canDelete: boolean;
  /**
   * O cadastro já vendeu? Código com venda não se troca no MESMO cadastro (fase
   * 4, 14/10/2026): desde 22/10/2026 trocá-lo separa o produto em duas variações
   * (`barcodeSplit`), e o editor avisa antes. Opcional por segurança de versão.
   */
  hasSales?: boolean;
  /**
   * Só na resposta da edição que trocou o código de um cadastro COM venda
   * (22/10/2026): este cadastro ficou com o código antigo, como a marca "M1"
   * (M2…), e o código novo nasceu noutra variação, sem marca. Omitido no resto.
   */
  barcodeSplit?: ProductBarcodeSplitDto;
  /**
   * Nome como o usuário vê: `name` mais os valores de grade entre colchetes, em
   * caixa alta. Igual a `name` em produto simples.
   *
   * Vem separado porque `name` é o que volta no PUT. Mandar o composto de volta
   * gravaria o colchete dentro do nome, e na leitura seguinte ele apareceria
   * duas vezes.
   */
  displayName: string;
  /** Valores de grade desta variação. Vazio em produto simples. */
  variationValues: ProductVariationValueDto[];
  /**
   * Caminho da primeira imagem do produto, ou nulo quando não há foto.
   *
   * Mesmo critério da busca do balcão (`ProductPdvSearchDto.imageUrl`): a foto é
   * a mesma em qualquer tela. Passe por `buildPublicImageUrl` antes de usar como
   * `src` — o servidor devolve o caminho relativo.
   *
   * **Opcional, e não `string | null`.** O C# declara `string?` e a API serializa
   * com `WhenWritingNull`: produto sem foto chega SEM o campo, não com `null`.
   * Exigir presença fazia o tipo prometer o que a API não entrega. Leia com
   * `?? null` ou compare com `== null`, que cobre os dois.
   */
  imageUrl?: string | null;
}

export interface TagDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  name: string;
  color: string;
  isPublic: boolean;
  /** Produtos ativos marcados com a etiqueta, contados pela própria listagem. */
  productCount: number;
}

export interface ProductTagDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  productId: number;
  tagId: number;
}

/**
 * Os tipos de grade que uma variação pode ter. Espelha o enum `GradeType`
 * do backend.
 *
 * A lista é FIXA desde 30/08/2026: não há mais catálogo de grades nem CRUD. O
 * catálogo global existia, tinha 8 grades e 99 opções cadastradas no banco de
 * dev — e ZERO produtos ligados a ele. A grade passou a nascer dentro da
 * variação, e é por isso que "Cor" pode ter duas opções num produto e cinco em
 * outro sem que os dois disputem um cadastro comum.
 *
 * "Modelo" deixou de existir em 14/10/2026 (decisão do dono): modelo diferente
 * é outro produto. O código 3 virou MARCA — na importação, a grade "Modelo"
 * guardava quase sempre o rótulo de fabricante ("ORIGINAL", "CÓPIA") —, e sabor
 * e estampa ganharam código próprio. O número é o que o banco grava; não
 * renumere.
 */
export const GRADE_TYPE = {
  Size: 1,
  Color: 2,
  Brand: 3,
  Flavor: 4,
  Print: 5,
} as const;

export type GradeTypeCode = (typeof GRADE_TYPE)[keyof typeof GRADE_TYPE];

/** Rótulo de cada grade, para a tela não repetir o mapa em três lugares. */
export const GRADE_TYPE_LABELS: Record<GradeTypeCode, string> = {
  [GRADE_TYPE.Size]: "Tamanho",
  [GRADE_TYPE.Color]: "Cor",
  [GRADE_TYPE.Brand]: "Marca",
  [GRADE_TYPE.Flavor]: "Sabor",
  [GRADE_TYPE.Print]: "Estampa",
};

/**
 * As grades em ORDEM ALFABÉTICA do rótulo — a ordem dos selects e da modal
 * "Configurar Variações" (pedido do dono, 14/10/2026; é a regra de todo select
 * do admin, `convencoes-de-interface.md`).
 */
export const GRADE_TYPES_ALPHABETICAL: GradeTypeCode[] = (Object.values(GRADE_TYPE) as GradeTypeCode[]).sort(
  (a, b) => GRADE_TYPE_LABELS[a].localeCompare(GRADE_TYPE_LABELS[b], "pt-BR"),
);

/** Um valor de grade de uma variação: "Cor = AZUL". */
export interface ProductVariationValueDto {
  /**
   * Enum GradeType — chega como NOME ("Color"), não como código.
   *
   * O backend registra `JsonStringEnumConverter`, e foi essa mesma armadilha que
   * já fez meia retaguarda sumir do menu (ver `routes.ts` do admin). Normalize
   * com `enumCode(valor, GRADE_TYPE)` na fronteira, nunca compare direto.
   */
  gradeType: EnumValue;
  value: string;
  displayOrder: number;
}

export interface ImageDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  name: string;
  type: number;
  uuid: string;
  url: string;
  version: number;
}

/**
 * Uma foto da galeria do GRUPO de produto.
 *
 * Substituiu o `ProductImageDto` (foto por SKU) em 12/09/2026: a galeria passou
 * a pertencer ao grupo, que é o que a tela edita e o que a loja publica. Traz
 * `url` e `name` junto porque quem acabou de sincronizar precisa exibir o
 * resultado sem uma segunda consulta ao catálogo de imagens.
 */
export interface ProductGroupImageDto {
  id: number;
  productGroupId: number;
  imageId: number;
  displayOrder: number;
  /** Caminho relativo; passe por `buildPublicImageUrl` antes do `<img src>`. */
  url: string;
  name: string;
}

/** Etiqueta de uma linha da tabela de produtos, já com nome e cor resolvidos. */
export interface ProductTableTagDto {
  id: number;
  name: string;
  color: string;
}

/**
 * Imagem de uma linha da tabela de produtos, já com a URL resolvida.
 *
 * `associationId`, `createdAt` e `updatedAt` são da ASSOCIAÇÃO (`ProductImage`),
 * não do arquivo: é esse id que a troca da imagem principal usa para reordenar e
 * remover sem consultar `/ProductImages?productId=` de novo.
 */
export interface ProductTableImageDto {
  associationId: number;
  createdAt: string;
  updatedAt?: string | null;
  imageId: number;
  displayOrder: number;
  name: string;
  url: string;
}

/**
 * Uma LINHA da tabela de produtos do admin (`GET /Products/table`) — um grupo de
 * produto com tudo que a tela mostra dele, resolvido no servidor.
 *
 * Substitui a cascata de quatro níveis que a tela montava sozinha: grupos,
 * produtos por grupo, etiquetas e imagens por produto, e cada imagem por id.
 * Numa página de 20 grupos com variações isso passava de 200 requisições e
 * quatro idas e voltas em série antes da primeira linha aparecer.
 *
 * Os campos do GRUPO e os do PRODUTO representante vêm separados de propósito: a
 * tabela exibe o nome do grupo, mas a edição rápida de preço faz PUT no produto e
 * precisa mandar o nome verdadeiro — mandar o nome do grupo renomeia o produto
 * silenciosamente, com registro no histórico.
 */
export interface ProductTableRowDto {
  productGroupId: number;
  productGroupName: string;
  productGroupDescription?: string | null;
  hasVariations: boolean;
  /** "Controlar estoque por variação" do grupo (15/10/2026). */
  stockPerVariation: boolean;
  showOnSite: boolean;
  /** Observação de uso interno do grupo — nunca aparece no site nem no PDV. */
  productGroupNotes?: string | null;
  /** Datas do GRUPO — é o grupo que a linha representa. */
  createdAt: string;
  updatedAt?: string | null;
  categoryId: number;
  categoryName: string;
  departmentId: number;
  departmentName: string;
  /** Zero quando o grupo ainda não tem nenhum produto ativo. */
  productId: number;
  productName: string;
  productDescription?: string | null;
  barcode: string;
  price: number;
  costPrice: number;
  /** Estoque do GRUPO: a SOMA das variações, não o saldo do representante. */
  stock: number;
  minStock: number;
  /** Enum ProductStatus — pode vir como número ou nome; use `enumCode`. */
  status: EnumValue;
  /*
   * As marcas da coluna de estoque. Na linha do GRUPO, cada uma vale se
   * qualquer variação estiver assim — como o estoque, que é a soma delas.
   */
  /**
   * Controlado e no estoque mínimo que vale para ele (o próprio ou o padrão da
   * loja), ou esgotado — o vermelho da coluna de estoque (04/10/2026). Opcional
   * por segurança de versão: ausente, nada é destacado.
   */
  atMinimumStock?: boolean;
  /** Está no relatório de estoque baixo — a etiqueta "Comprar!". */
  needsRestock?: boolean;
  /** Tem compra "A caminho" — a etiqueta "Comprado", que prevalece sobre "Comprar!". */
  purchaseInTransit?: boolean;
  /**
   * Compra nos últimos 7 dias num produto que não é novidade (04/11/2026): acende
   * o item "Banner de reposição" no menu da linha. Opcional por segurança de
   * versão: ausente (API anterior), o item não aparece.
   */
  isRecentRestock?: boolean;
  /**
   * Em dia na conferência contínua (10/12/2026): todas as variações com saldo
   * contadas nos últimos 90 dias — a marca verde da listagem. É a contagem que
   * vence primeiro. Ausente quando não está em dia ou não tem saldo.
   */
  stockCountedAt?: string;
  /** Produtos ativos do grupo. Grupo sem variações tem 1. */
  variationCount: number;
  tags: ProductTableTagDto[];
  /** Na ordem de exibição; a primeira é a principal. */
  images: ProductTableImageDto[];
  /**
   * As variações do grupo, por id crescente — a mais antiga primeiro. **Vazia em
   * grupo sem variações.**
   *
   * Vem junto na resposta da tabela porque o servidor já carrega os produtos do
   * grupo para eleger o representante: pedir de novo a cada linha aberta seria
   * reconstruir a cascata que o endereço agregado veio matar.
   */
  variations: ProductTableVariationDto[];
}

/** Uma variação do grupo, para a linha da tabela abrir e mostrar o que tem dentro. */
export interface ProductTableVariationDto {
  id: number;
  /** Nome COMPOSTO — "CUECA INFANTIL CORES [G, SLIP]". */
  name: string;
  price: number;
  stock: number;
  /** Enum ProductStatus — pode vir como número ou nome; use `enumCode`. */
  status: EnumValue;
  /**
   * Controlado e no estoque mínimo que vale para ele (o próprio ou o padrão da
   * loja), ou esgotado — o vermelho da coluna de estoque (04/10/2026). Opcional
   * por segurança de versão: ausente, nada é destacado.
   */
  atMinimumStock?: boolean;
  /** Está no relatório de estoque baixo — a etiqueta "Comprar!". */
  needsRestock?: boolean;
  /** Tem compra "A caminho" — a etiqueta "Comprado", que prevalece sobre "Comprar!". */
  purchaseInTransit?: boolean;
}

export interface SupplierDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  name: string;
  corporateName: string | null;
  document: string | null;
  salesRepresentative: string;
  phone: string;
  email: string | null;
  minimumPurchaseValue: number;
  /**
   * Enum SupplierStatus — chega pelo NOME (`"Inactive"`); leia com `enumCode` e
   * `SUPPLIER_STATUS`.
   *
   * Declarado `number` até 15/10/2026, e custou o mesmo que custou em
   * `UserListDto`: a modal de edição procurava `"Inactive"` entre as opções
   * `"1"` e `"2"`, não achava e caía em Ativo — salvar de novo reativava o
   * fornecedor sem ninguém ter escolhido isso.
   */
  status: EnumValue;
  city: string;
  state: string;
  avatarColor: string;
  description: string | null;
  /**
   * Fornecedor de compra recorrente. Filtro da tela de desempenho — comparar
   * quem se compra todo mês com quem se comprou uma vez distorce o ranking.
   */
  isRecurring: boolean;
  /**
   * O "fornecedor" é uma plataforma com vários vendedores (Shopee, Mercado
   * Livre). Exige o link na compra fora de Pendente e dispensa a leitura de
   * risco por concentração de faturamento.
   *
   * Desde 14/10/2026 é DERIVADO de `type === "Marketplace"` no servidor: continua
   * na resposta para quem já o lê (compras, desempenho de fornecedores), mas não
   * vai mais no cadastro — quem grava é o `type`.
   */
  isMarketplace: boolean;
  /**
   * Tipo do fornecedor (14/10/2026), pelo NOME do enum. Opcional por segurança
   * de versão: um backend anterior responde sem ele, e a tela trata como "não
   * informado".
   */
  type?: SupplierType;
}

/**
 * Tipo do fornecedor (14/10/2026). O backend serializa pelo NOME.
 *
 * - `Marketplace`: plataforma com vários vendedores — a compra exige o link.
 * - `Wholesale` (atacado) e `Retail` (varejo): a entrada de compra com poucas
 *   unidades de um produto (limite em Configurações › Estoque) desliga o
 *   controle de estoque dele com o motivo `PlanTrip`.
 * - `Factory`: compra direta da fábrica, fora da regra acima.
 * - `Distributor` e `Other`: sem efeito em outras telas.
 */
export type SupplierType = "Wholesale" | "Distributor" | "Factory" | "Marketplace" | "Retail" | "Other";

/**
 * Os tipos na ordem do seletor, com o rótulo de tela: alfabética, com "Outros"
 * por último — "Outros" no meio do alfabeto esconderia a opção de escape.
 */
export const SUPPLIER_TYPE_OPTIONS: ReadonlyArray<{ value: SupplierType; label: string }> = [
  { value: "Wholesale", label: "Atacado" },
  { value: "Distributor", label: "Distribuidor" },
  { value: "Factory", label: "Fábrica" },
  { value: "Marketplace", label: "Marketplace" },
  { value: "Retail", label: "Varejo" },
  { value: "Other", label: "Outros" },
];

/** Rótulo do tipo; vazio quando o backend não o mandou. */
export function supplierTypeLabel(type: SupplierType | null | undefined): string {
  return SUPPLIER_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? "";
}

export interface SaleDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  customerId: number | null;
  /**
   * Consumidor da venda: o nome do cliente cadastrado quando há um, senão o
   * nome informado no balcão. Nulo em consumidor não identificado.
   */
  customerName?: string | null;
  /** CPF/CNPJ do consumidor, do cadastro ou informado no balcão. */
  customerDocument?: string | null;
  /** Operador que registrou a venda. Nulo nas vendas migradas. */
  userId?: number | null;
  /** Nome completo do operador que registrou a venda. */
  userName?: string | null;
  /** Sessão de caixa da venda. Nulo nas vendas migradas e fora do PDV. */
  cashRegisterSessionId?: number | null;
  /**
   * Venda registrada pelo PDV. A correção do painel não muda a data dela — para
   * mudar, cancela e registra de novo pelo Admin (decisão do dono, 06/10/2026).
   * Só o detalhe (`GET /Sales/{id}`) a preenche.
   */
  fromPdv?: boolean;
  total: number;
  /** Desconto TOTAL da venda. Quando há cupom, ele JÁ ESTÁ incluído aqui. */
  discount: number;
  /**
   * Parcela de `discount` atribuída ao cupom.
   *
   * **JÁ ESTÁ INCLUÍDA em `discount` — NÃO SOMAR.** Existe para discriminar a
   * origem do abatimento. Somar os dois inflaria o desconto e reduziria o lucro
   * em todo relatório que consolida venda. Zero nas vendas sem cupom.
   *
   * A API sempre manda o campo (é `decimal`, não anulável); ele é opcional aqui
   * por causa das vendas gravadas no histórico local do PDV antes desta feature,
   * que sobem sem ele — leia com `?? 0`.
   */
  couponDiscount?: number;
  /**
   * Código do cupom como saiu impresso no comprovante daquela venda.
   *
   * Os cinco campos de cupom vêm do SNAPSHOT do resgate, não da definição atual
   * do cadastro: sem eles a reimpressão leria o cupom de hoje e a segunda via
   * sairia diferente da primeira depois de qualquer edição — pior que não
   * reimprimir. Ausente nas vendas sem cupom (o backend omite nulo).
   */
  couponCode?: string | null;
  /** Descrição do cupom impressa ao lado do código. Do snapshot do resgate. */
  couponDescription?: string | null;
  /**
   * Tipo do desconto do cupom no momento da venda (enum `CouponDiscountType`).
   * Pode vir como número ou nome; use `enumCode` com `COUPON_DISCOUNT_TYPE`.
   */
  couponDiscountType?: EnumValue;
  /**
   * O que a venda fez no cartão fidelidade do cliente. Só vem na resposta do
   * registro e da reedição do PDV (01/10/2026); omitido em toda outra leitura.
   */
  loyalty?: LoyaltySaleOutcomeDto | null;
  /**
   * Percentual ou reais do cupom no momento da venda, para o comprovante
   * escrever "(10%)" ou "(R$ 20,00)". Do snapshot do resgate.
   */
  couponDiscountValue?: number | null;
  paymentMethodId?: number | null;
  paymentMethodInstallmentId?: number | null;
  paymentMethodName?: string | null;
  installments?: number;
  transactionFee?: number;
  /** Enum PaymentStatus — pode vir como número ou nome; use `enumCode`. */
  paymentStatus: EnumValue;
  notes: string | null;
  /**
   * "É sua primeira compra aqui?" (06/12/2026). Omitido quando não se sabe:
   * vendas anteriores à pergunta, venda sem cliente que não respondeu, admin.
   */
  firstPurchase?: boolean | null;
  /**
   * Sexo marcado de olho na venda sem cliente (`CUSTOMER_GENDER`); zero ou
   * "NotInformed" quando não marcado. Pode vir como número ou nome: use `enumCode`.
   */
  observedGender?: EnumValue;
  /**
   * Idade aparente na venda sem cliente (`OBSERVED_AGE_RANGE`); zero ou
   * "NotObserved" quando não marcada. Pode vir como número ou nome: use `enumCode`.
   */
  observedAgeRange?: EnumValue;
  /** Quando o operador marcou o vale de volta como entregue; omitido quando não marcou. */
  voucherHandedOutAt?: string | null;
  /**
   * Quanto da venda foi pago com vale-troca. PARCELA de `discount`, como o cupom:
   * não somar. Ausente numa API anterior a 22/12/2026.
   */
  storeCreditDiscount?: number;
  /** Os vales usados nesta venda, com a sobra de cada um. */
  storeCredits?: StoreCreditDto[];
  /** Situação quanto a devoluções; use `enumCode` com `SALE_RETURN_SITUATION`. */
  returnSituation?: EnumValue;
  /** Soma do que já voltou ao cliente por esta venda, em vale ou dinheiro. */
  returnedAmount?: number;
  /** Quanto já saiu em dinheiro pelos vales desta venda, inclusive pelas sobras. */
  refundedAmount?: number;
  /** As devoluções, da mais antiga para a mais nova, inclusive as desfeitas. */
  returns?: SaleReturnDto[];
  /** Último dia em que a venda ainda pode ser cancelada (30 dias). */
  cancellableUntil?: string;
  /** Formas de pagamento da venda (uma venda pode ter N formas). */
  payments?: SalePaymentDto[];
  items?: SaleItemDto[];
}

// ---------------------------------------------------------------------------
// Trocas, devoluções e vale-troca (22/12/2026).
// Contrato do backend em Uaus.Backend.Api/docs/trocas-e-devolucoes.md.
// ---------------------------------------------------------------------------

/** Situação da venda quanto a devoluções (enum `SaleReturnSituation`). */
export const SALE_RETURN_SITUATION = { None: 0, Partial: 1, Full: 2, Cancelled: 3 } as const;
/** De onde veio a devolução (enum `SaleReturnKind`). */
export const SALE_RETURN_KIND = { Return: 1, SaleCancellation: 2 } as const;
/** Situação de uma devolução (enum `SaleReturnStatus`). */
export const SALE_RETURN_STATUS = { Confirmed: 1, Undone: 2 } as const;
/** Situação de um vale-troca (enum `StoreCreditStatus`). */
export const STORE_CREDIT_STATUS = { Open: 1, Redeemed: 2, Refunded: 3, Cancelled: 4 } as const;
/** Filtro de devolução das listas de venda (enum `SaleReturnFilter`). */
export const SALE_RETURN_FILTER = { WithReturn: 1, PaidWithStoreCredit: 2 } as const;

/** Um vale-troca: o dinheiro do cliente guardado num código que vale uma vez. */
export interface StoreCreditDto {
  id: number;
  code: string;
  amount: number;
  /** Enum `StoreCreditStatus`; use `enumCode` com `STORE_CREDIT_STATUS`. */
  status: EnumValue;
  /** A situação em português, pronta para a tela. */
  statusName: string;
  /** A venda que teve o item devolvido. */
  saleId: number;
  customerName?: string | null;
  issuedAt: string;
  issuedByUserName?: string | null;
  /** Quando deixou de valer: usado, devolvido em dinheiro ou cancelado. */
  closedAt?: string | null;
  closedByUserName?: string | null;
  redeemedSaleId?: number | null;
  redeemedAmount: number;
  refundedAmount: number;
  refundPaymentMethodName?: string | null;
  refundNotes?: string | null;
  /** O vale que deixou esta sobra. */
  originCode?: string | null;
  /** O vale novo com a sobra deste. */
  leftoverCode?: string | null;
  leftoverAmount?: number | null;
}

/** O resumo da aba Vales. */
export interface StoreCreditSummaryDto {
  openCount: number;
  openAmount: number;
  refundedLast30Days: number;
}

export interface SaleReturnItemDto {
  id: number;
  saleItemId: number;
  productId: number;
  productName?: string | null;
  quantity: number;
  amount: number;
  /** Enum `SaleReturnReason`; use `enumCode` com `SALE_RETURN_REASON` do core. */
  reason: EnumValue;
  /** O motivo em português, pronto para a tela. */
  reasonName: string;
  /** Enum `SaleReturnDestination`; use `enumCode` com `SALE_RETURN_DESTINATION` do core. */
  destination: EnumValue;
}

/** Uma devolução registrada numa venda. */
export interface SaleReturnDto {
  id: number;
  saleId: number;
  /** Enum `SaleReturnKind`; use `enumCode` com `SALE_RETURN_KIND`. */
  kind: EnumValue;
  /** Enum `SaleReturnStatus`; use `enumCode` com `SALE_RETURN_STATUS`. */
  status: EnumValue;
  occurredAt: string;
  userName?: string | null;
  amount: number;
  notes?: string | null;
  undoneAt?: string | null;
  undoneByUserName?: string | null;
  /** O vale ainda não foi usado: a devolução pode ser desfeita. */
  canUndo: boolean;
  /** Ausente quando o item saiu de graça e não há o que devolver. */
  storeCredit?: StoreCreditDto | null;
  items: SaleReturnItemDto[];
}

export interface SalePaymentDto {
  id: number;
  saleId: number;
  paymentMethodId: number;
  paymentMethodName?: string | null;
  paymentMethodInstallmentId?: number | null;
  /** Valor pago nesta forma. Nulo quando a origem não informou a divisão. */
  amount: number | null;
  installments: number;
  transactionFee: number;
  sequence: number;
}

/**
 * Uma saída de UM produto por venda — a linha da aba Vendas da tela do produto
 * (`GET /SaleItems/by-product/{productId}`).
 *
 * Recorte do item com o que a linha desenha; o resto da venda vem de
 * `GET /Sales/{id}` quando o operador abre o olho.
 */
export interface ProductSaleDto {
  /** Venda que contém o item — é o que o olho da linha abre. */
  saleId: number;
  /** Item da venda; distingue duas linhas do mesmo produto na mesma venda. */
  saleItemId: number;
  /** Data e hora DA VENDA (no item migrado, a do item é a da importação). */
  createdAt: string;
  quantity: number;
  /** Preço unitário praticado, já líquido do desconto do item. */
  unitPrice: number;
  /** Desconto unitário do item, em reais; o preço de tabela era `unitPrice + discount`. */
  discount: number;
  subtotal: number;
  /** Total DA VENDA inteira, não deste item: diz se o produto puxa venda grande. */
  saleTotal: number;
  /** Status da venda (`PAYMENT_STATUS`); `Cancelled` quer dizer que o estoque voltou. */
  paymentStatus: EnumValue;
}

export interface SaleItemDto {
  id: number;
  createdAt: string;
  updatedAt: string | null;
  saleId: number;
  productId: number;
  productName?: string | null;
  /** Código de barras do produto, impresso no cupom para conferência. */
  barcode?: string | null;
  quantity: number;
  unitPrice: number;
  /**
   * Desconto unitário concedido no item, em reais, apenas para auditoria: o
   * preço de tabela no momento da venda era `unitPrice + discount - surcharge`.
   * O subtotal continua sendo quantidade vezes o preço líquido.
   */
  discount?: number;
  /**
   * Acréscimo unitário cobrado no item, em reais — o serviço embutido no
   * produto, como gravar músicas no pendrive.
   *
   * Espelho do `discount`, com o sinal trocado: é auditoria e **já está dentro
   * do `unitPrice`**, então não entra em nenhuma soma de total. Ausente nas
   * vendas gravadas antes da feature — leia sempre com `?? 0`.
   */
  surcharge?: number;
  /**
   * Justificativa do acréscimo, escrita pelo operador no ato da venda. Sai
   * impressa no cupom e no histórico.
   *
   * Ausente quando não houve acréscimo: o backend omite nulo do JSON.
   */
  surchargeReason?: string | null;
  /**
   * Promoção que abateu esta linha, ou ausente quando o preço foi o de tabela.
   *
   * É o vínculo que a apuração da promoção usa para somar quantidade e
   * investimento. Ausente nas vendas gravadas antes da feature.
   */
  promotionId?: number | null;
  /**
   * Parcela unitária de `discount` que veio da promoção, em reais.
   *
   * **Parcela, não adição** — já está dentro de `discount`, e somá-la de novo
   * inflaria o desconto em qualquer relatório. É o que separa o preço do cartaz
   * do desconto que o operador deu no balcão. Leia com `?? 0`.
   */
  promotionDiscount?: number;
  subtotal: number;
  /** Unidades desta linha já devolvidas. Ausente numa API anterior a 22/12/2026. */
  returnedQuantity?: number;
  /** Quanto já voltou ao cliente por esta linha, em vale ou dinheiro. */
  returnedAmount?: number;
  /**
   * O que o cliente pagou por esta linha, já sem a parte dela nos descontos da
   * venda: a base do valor do vale. Só vem com a venda inteira; zero no item avulso.
   */
  paidAmount?: number;
  /** Custo unitário praticado no momento da venda. */
  unitCost: number;
  totalCost: number;
  profit: number;
}

// ---------------------------------------------------------------------------
// DTOs do módulo financeiro (custos fixos, sócios, relatório e fechamentos).
// Contrato do backend em Uaus.Backend.Api/docs/financeiro.md.
//
// Nota: o backend serializa com WhenWritingNull — campos null são OMITIDOS do
// JSON e chegam aqui como undefined. Compare com == null ou use ??.
// ---------------------------------------------------------------------------

/** Custo fixo mensal (aluguel, contador, energia...). */
export interface FixedCostDto {
  id: number;
  createdAt: string;
  updatedAt?: string | null;
  name: string;
  /** Valor mensal cheio. Entra por competência: cada mês tocado lança o valor inteiro, sem pró-rata. */
  monthlyAmount: number;
  /** Início da vigência, normalizado pelo backend para o dia 1 do mês (competência mensal). */
  startsOn: string;
  /** Fim da vigência (também dia 1 do mês). Null/omitido = custo ainda vigente. */
  endsOn?: string | null;
  notes?: string | null;
}

/** Dados enviados ao criar/editar um custo fixo (SaveFixedCostRequest do backend). */
export interface SaveFixedCostPayload {
  name: string;
  /** Deve ser maior que zero. */
  monthlyAmount: number;
  /** Data no formato "yyyy-MM-01" — o backend normaliza para o dia 1 do mês. */
  startsOn: string;
  /** "yyyy-MM-01" ou null/omitido para custo vigente; deve ser >= startsOn. */
  endsOn?: string | null;
  notes?: string | null;
}

/** Sócio da empresa, dono de um percentual do lucro líquido. */
export interface PartnerDto {
  id: number;
  createdAt: string;
  updatedAt?: string | null;
  name: string;
  /**
   * Percentual do lucro líquido (0–100). A soma entre os sócios ATIVOS deve ser
   * 100,00 para permitir um fechamento. Desativar o sócio zera o percentual.
   */
  profitSharePercentage: number;
  isActive: boolean;
}

/** Dados enviados ao criar um sócio (nasce ativo, com percentual 0). */
export interface CreatePartnerPayload {
  name: string;
}

/** Dados enviados ao editar um sócio. Desativar zera o percentual no backend. */
export interface UpdatePartnerPayload {
  name: string;
  isActive: boolean;
}

/** Percentual atual de um sócio na tela de distribuição de lucros. */
export interface PartnerProfitShareItemDto {
  partnerId: number;
  partnerName: string;
  percentage: number;
  isActive: boolean;
}

/** Distribuição de lucros vigente entre os sócios. */
export interface PartnerProfitSharesDto {
  /** Soma dos percentuais; precisa estar em 100,00 (entre ativos) para fechar um período. */
  totalPercentage: number;
  shares: PartnerProfitShareItemDto[];
}

/** Novos percentuais: deve conter EXATAMENTE todos os sócios ativos e somar 100,00. */
export interface UpdatePartnerProfitSharesPayload {
  shares: Array<{ partnerId: number; percentage: number }>;
}

/** Totais de vendas do período — mesma conta do Dashboard (fonte única no backend). */
export interface FinancialPeriodTotalsDto {
  revenue: number;
  cost: number;
  /** Lucro bruto = Σ lucro dos itens − descontos de cabeçalho, vendas canceladas excluídas. */
  profit: number;
  discount: number;
  marginPercentage: number;
  salesCount: number;
  cancelledSalesCount: number;
  itemsCount: number;
  averageTicket: number;
  startDate: string;
  endDate: string;
}

/** Perdas agrupadas por motivo (baixas de estoque confirmadas no período). */
export interface FinancialReportWriteOffByReasonDto {
  /** Enum StockWriteOffReason — pode vir como número ou nome; use `enumCode`. */
  reason: EnumValue;
  reasonName: string;
  totalCost: number;
  totalQuantity: number;
}

/**
 * Baixas do período (perda, doação, consumo), a custo FIFO.
 *
 * Desde a conta nova (23/11/2026, `calculationVersion` 2) elas ENTRAM no lucro
 * líquido, numa linha própria: é o produto que saiu da loja sem virar dinheiro.
 * Continuam fora do faturamento, do caixa e da faixa de compras.
 *
 * A baixa de motivo Inventário NÃO está aqui desde 10/12/2026 (versão 3): é a
 * falta achada na contagem, e vai para `inventoryAdjustments`, fora do lucro.
 */
export interface FinancialReportWriteOffsDto {
  totalCost: number;
  totalQuantity: number;
  byReason: FinancialReportWriteOffByReasonDto[];
}

/** Quanto um custo fixo pesou no período (meses de competência × valor mensal). */
export interface FinancialReportFixedCostItemDto {
  fixedCostId: number;
  name: string;
  monthlyAmount: number;
  /** Meses-calendário tocados pelo período em que o custo estava vigente — sem pró-rata. */
  monthsCount: number;
  total: number;
}

/** Custos fixos consolidados do período. */
export interface FinancialReportFixedCostsDto {
  total: number;
  items: FinancialReportFixedCostItemDto[];
}

/** Distribuição prevista para um sócio, calculada com os percentuais atuais. */
export interface PartnerDistributionItemDto {
  partnerId: number;
  partnerName: string;
  percentage: number;
  /**
   * Round(lucro líquido × percentual / 100, 2). O resíduo de arredondamento vai
   * para o sócio de maior percentual. Lucro negativo distribui prejuízo.
   */
  amount: number;
}

/**
 * Acertos de inventário do período (10/12/2026): o que a contagem achou a menos
 * (baixa de motivo Inventário, a custo FIFO) e a mais (entrada de ajuste manual,
 * a custo). Informativo: corrige o número do estoque e NÃO entra no lucro — o
 * erro de contagem de meses atrás não é resultado do mês em que foi achado.
 */
export interface FinancialReportInventoryAdjustmentsDto {
  shortageCost: number;
  shortageQuantity: number;
  surplusCost: number;
  /** Sobras − faltas: positivo, o estoque achado valia mais do que o sumido. */
  net: number;
}

/**
 * Queima de estoque do período (pedido do dono, 10/12/2026): os itens vendidos
 * com margem abaixo de `marginThresholdPercent` (10%) sobre o preço da linha —
 * perto do custo ou abaixo dele. O número acompanhado é `recoveredCost`, o custo
 * resgatado: o dinheiro parado na prateleira que voltou para o caixa.
 *
 * Informativo: esses itens já estão nas vendas, no CMV e no lucro bruto. O
 * desconto da venda e o cupom não entram na margem da linha.
 */
export interface FinancialReportStockClearanceDto {
  /** O custo FIFO dos itens queimados, inteiro. */
  cost: number;
  /**
   * Custo resgatado: por linha, o menor entre o preço e o custo — vendido abaixo
   * do custo, só o preço voltou ao caixa.
   */
  recoveredCost: number;
  /** O que esses itens renderam (subtotal das linhas). */
  revenue: number;
  /** revenue − cost. Negativo: a queima foi abaixo do custo. */
  profit: number;
  quantity: number;
  marginThresholdPercent: number;
}

/** Custos variáveis lançados no período (Carteira), na ordem da data. */
export interface FinancialReportExpensesDto {
  total: number;
  items: FinancialReportExpenseItemDto[];
}

/** Um custo lançado no período. */
export interface FinancialReportExpenseItemDto {
  expenseId: number;
  expenseDate: string;
  description: string;
  amount: number;
}

/**
 * Relatório financeiro do período — PRÉVIA calculada ao vivo; o documento oficial é o fechamento.
 *
 * Usa a MESMA conta do resultado do fechamento (versão 4): sem isso, o resumo e
 * o fechamento do mesmo mês dariam lucros diferentes.
 */
export interface FinancialReportSummaryDto {
  startDate: string;
  endDate: string;
  sales: FinancialPeriodTotalsDto;
  /**
   * ENTRADAS de estoque do período, pela data de entrada, inclusive o ajuste
   * manual — informativas. A tela as chama de "Entradas de estoque"; o dinheiro
   * que saiu é `purchasesPaidTotal`.
   */
  purchasesTotal: number;
  writeOffs: FinancialReportWriteOffsDto;
  fixedCosts: FinancialReportFixedCostsDto;
  /** = sales.profit. */
  grossProfit: number;
  /** Vendas líquidas + descontos concedidos (todos). */
  grossSales: number;
  /** Desconto na venda + desconto no item. Promoção e cupom são PARCELAS, nunca somas. */
  discountsTotal: number;
  /** Desconto no item (por unidade × quantidade). */
  itemDiscountsTotal: number;
  /** Parcela do desconto no item que veio de promoção. */
  promotionDiscountsTotal: number;
  /** Parcela do desconto na venda que veio de cupom. */
  couponDiscountsTotal: number;
  /** Faltas e sobras achadas na contagem, a custo — fora do lucro (versão 3). */
  inventoryAdjustments: FinancialReportInventoryAdjustmentsDto;
  /**
   * Itens vendidos com margem abaixo de 10% (10/12/2026). Opcional por segurança
   * de versão: ausente (API anterior), a tela não mostra a linha.
   */
  stockClearance?: FinancialReportStockClearanceDto;
  /** Compras pagas (K): compras A caminho e Lançado pela data da compra, mais entradas diretas. */
  purchasesPaidTotal: number;
  /** Aportes dos sócios com data no período. */
  contributionsTotal: number;
  /** Parcela dos aportes com destino aos custos do mês. */
  contributionsToCosts?: number;
  /** Reinvestimentos lançados no período. Informativo: não mudam o lucro nem a distribuição. */
  reinvestmentsTotal?: number;
  /** Ajustes das conferências de caixa do período. Informativo: fora do lucro. */
  cashAdjustmentsTotal?: number;
  /**
   * Custos lançados no período (insumos e eventuais), no lucro desde 26/12/2026.
   * Opcional por segurança de versão, como as taxas.
   */
  expenses?: FinancialReportExpensesDto;
  /** Taxas de cartão das vendas do período, no lucro desde 26/12/2026. */
  cardFeesTotal?: number;
  /**
   * Conta da versão 4 do fechamento: grossProfit − baixas (sem as de inventário)
   * − fixedCosts.total − expenses.total − cardFeesTotal.
   */
  netProfit: number;
  /** Sócios ativos com os percentuais atuais; vazio se a distribuição não foi configurada. */
  partnerDistribution: PartnerDistributionItemDto[];
  /** Avisos como período parcial de mês ou distribuição não configurada. */
  warnings: string[];
}

/**
 * Rateio de um sócio dentro de um fechamento. Nome, percentual e valor são
 * CONGELADOS na confirmação: editar o sócio depois não altera este registro.
 */
export interface FinancialClosingShareDto {
  partnerId: number;
  partnerName: string;
  percentage: number;
  /** Valor congelado; o resíduo de arredondamento já foi aplicado ao sócio de maior percentual. */
  amount: number;
  /**
   * O que o sócio RECEBEU. Na versão 4 é o próprio `amount` (zero no prejuízo): o
   * lucro é sempre distribuído inteiro. Nas 2 e 3 era digitado; zero nos antigos.
   */
  withdrawnAmount: number;
}

/**
 * Custo variável de um fechamento: insumo ou gasto eventual do mês. Na versão 4 é
 * a cópia do que foi lançado na Carteira; até a 3, era digitado no fechamento.
 */
export interface FinancialClosingVariableCostDto {
  description: string;
  /** Valor descontado do lucro bruto. Sempre positivo. */
  amount: number;
}

/**
 * Os números da conta nova (versão 2, 23/11/2026), comuns ao documento e à
 * prévia: descontos por origem, sobras, caixa do mês e a corrente de saldos.
 *
 * Nos fechamentos antigos (`calculationVersion` 1, de março a outubro/2026)
 * nada disto foi calculado, e eles não são recalculados: a tela mostra "—" nos
 * campos novos em vez de ler os zeros que vierem, e diz por quê.
 */
export interface FinancialClosingStatementDto {
  /**
   * Qual conta o documento usou: 1 nos antigos (baixas fora do lucro e só o
   * desconto da venda), 2 de 23/11 a 10/12/2026 (sobras e baixas de inventário
   * DENTRO do lucro), 3 até 26/12/2026 (acertos de inventário fora do lucro), 4 nos
   * novos (custos lançados e taxas no lucro, distribuído inteiro).
   */
  calculationVersion: number;
  /** Vendas líquidas + descontos concedidos (todos). */
  grossSales: number;
  /** `discounts` (o da venda) + `itemDiscountsTotal`. */
  discountsTotal: number;
  /** Desconto no item, por unidade × quantidade. */
  itemDiscountsTotal: number;
  /** PARCELA do desconto no item que veio de promoção — já está dentro dele. */
  promotionDiscountsTotal: number;
  /** PARCELA do desconto na venda que veio de cupom — já está dentro dele. */
  couponDiscountsTotal: number;
  /** Sobras que somaram no lucro — só na versão 2; zero na 3, em que a sobra é `inventorySurplusTotal`. */
  stockSurplusTotal: number;
  /** Versão 3: faltas achadas na contagem, a custo. Informativo, fora do lucro. */
  inventoryShortageTotal: number;
  /** Versão 3: sobras achadas na contagem, a custo. Informativo, fora do lucro. */
  inventorySurplusTotal: number;
  /** Compras pagas (K) — o dinheiro que saiu, pela data da compra. */
  purchasesPaidTotal: number;
  /** Aportes dos sócios com data no mês. */
  contributionsTotal: number;
  /** O que saiu para os sócios. Na versão 4, o lucro líquido inteiro (zero no prejuízo). */
  withdrawalsTotal: number;
  /** Versão 4: taxas de cartão do mês, dentro do lucro. Zero nas anteriores. */
  cardFeesTotal: number;
  /** Versão 4: ajustes das conferências de caixa do mês — no saldo da loja, fora do lucro. */
  cashAdjustmentsTotal: number;
  /** Caixa do mês: vendas + aportes − compras pagas − fixos − lançados − taxas ± ajustes. */
  monthCash: number;
  /**
   * Saldo inicial (S): o confirmado no fechamento anterior. Na implantação é o
   * digitado, e pode faltar — aí não há conferência do calculado.
   */
  openingBalance?: number | null;
  /** Saldo inicial + caixa do mês − o que saiu para os sócios. Ausente sem saldo inicial. */
  calculatedBalance?: number | null;
  /** O que fica na loja e abre o mês seguinte: o calculado, ou o contado por quem conferiu. */
  closingBalance?: number | null;
  /** O que fica − o calculado: só difere de zero quando alguém contou. Ausente sem um dos dois. */
  balanceDifference?: number | null;
  /** Explicação da diferença — obrigatória quando ela passa de R$ 1,00. */
  balanceNotes?: string | null;
  /** Faixa de compras do fim do mês (`PURCHASE_BAND`). Ausente nos antigos. */
  purchaseBand?: EnumValue;
}

/**
 * Fechamento financeiro de um período. Todos os números são CONGELADOS na
 * confirmação — recalculados no servidor, nunca vindos do cliente.
 */
export interface FinancialClosingDto extends FinancialClosingStatementDto {
  id: number;
  createdAt: string;
  periodStart: string;
  /** Fim do período, inclusivo. */
  periodEnd: string;
  /** Vendas líquidas (V). */
  revenue: number;
  /** Desconto dado NA VENDA (cabeçalho). O total concedido é `discountsTotal`. */
  discounts: number;
  cogsCost: number;
  grossProfit: number;
  /** Entradas de estoque do período, pela data de entrada — informativas. */
  purchasesTotal: number;
  /**
   * Custo FIFO das baixas efetivadas. Na versão 2 desconta do lucro líquido; na
   * versão 1 era só informativo.
   */
  writeOffLossesTotal: number;
  /** Total por competência mensal (valor cheio de cada mês tocado, sem pró-rata). */
  fixedCostsTotal: number;
  /** Soma dos custos variáveis congelados. Zero quando não houve. */
  variableCostsTotal: number;
  netProfit: number;
  salesCount: number;
  notes?: string | null;
  closedByUserId: number;
  closedByUserName?: string | null;
  shares: FinancialClosingShareDto[];
  /** Gastos eventuais congelados, na ordem em que foram lançados. */
  variableCosts: FinancialClosingVariableCostDto[];
  /**
   * É o último fechamento — o ÚNICO que pode ser excluído. Excluir um do meio
   * deixaria o seguinte com um saldo inicial que não existe mais.
   */
  isLatest: boolean;
}

/**
 * Prévia de fechamento: mesmos números do fechamento, sem persistir nada.
 * Soma de percentuais ≠ 100 vira warning aqui (a confirmação é que recusa).
 */
export interface FinancialClosingPreviewDto extends FinancialClosingStatementDto {
  periodStart: string;
  /** Fim do período, inclusivo. */
  periodEnd: string;
  revenue: number;
  discounts: number;
  cogsCost: number;
  grossProfit: number;
  purchasesTotal: number;
  writeOffLossesTotal: number;
  fixedCostsTotal: number;
  variableCostsTotal: number;
  netProfit: number;
  salesCount: number;
  shares: FinancialClosingShareDto[];
  /** Detalhamento dos custos fixos considerados no período. */
  fixedCosts: FinancialReportFixedCostsDto;
  /**
   * Os custos lançados no mês, na ordem da data. A tela lista ESTA cópia: assim a
   * tabela e o lucro líquido ao lado saem da mesma resposta e não divergem.
   */
  variableCosts: FinancialClosingVariableCostDto[];
  /** Avisos como período parcial de mês ou soma de percentuais ≠ 100. */
  warnings: string[];
  /** Primeiro fechamento do fluxo novo: o saldo inicial é opcional. */
  isImplantation: boolean;
  /** As baixas do mês por motivo — a mesma lista do resumo financeiro. */
  writeOffsByReason: FinancialReportWriteOffByReasonDto[];
}

/**
 * O que a prévia recebe. Desde 26/12/2026 só o período é necessário: custos
 * lançados, taxas de cartão, a parte de cada sócio e o saldo que fica na loja
 * saem do servidor.
 */
export interface PreviewFinancialClosingPayload {
  periodStart: string;
  /** Inclusivo. */
  periodEnd: string;
  /**
   * Saldo no início do mês. Só vale na IMPLANTAÇÃO; fora dela o servidor usa o
   * saldo do fechamento anterior e ignora este.
   */
  openingBalance?: number | null;
  /**
   * Conferência de caixa, OPCIONAL: o dinheiro contado que ficou na loja depois da
   * distribuição. Ausente, vale o saldo calculado.
   */
  closingBalance?: number | null;
  /** Até 300 caracteres; obrigatória só quando houve contagem e a diferença passa de R$ 1,00. */
  balanceNotes?: string | null;
}

/**
 * Dados enviados ao confirmar um fechamento — o corpo da prévia mais as
 * observações. O servidor recalcula tudo.
 */
export interface CreateFinancialClosingPayload extends PreviewFinancialClosingPayload {
  notes?: string | null;
}

/** `GET /FinancialClosings/next`: o mês que aguarda fechamento. */
export interface FinancialClosingNextDto {
  /** "yyyy-MM". */
  month: string;
  periodStart: string;
  periodEnd: string;
  /** Primeiro fechamento do fluxo novo: o saldo inicial é opcional. */
  isImplantation: boolean;
  /** O saldo confirmado no fechamento anterior — ausente na implantação. */
  previousClosingBalance?: number | null;
}

// ---------------------------------------------------------------------------
// Aportes dos sócios e faixa de compras (PLANO-FINANCEIRO.md, seção 6.1).
// ---------------------------------------------------------------------------

/**
 * Aporte de um sócio: dinheiro que entra como saldo disponível do mês.
 *
 * NÃO é dívida da loja com o sócio (decisão 9): sem saldo devedor nem
 * devolução — o painel só mostra quanto cada sócio já aportou.
 */
export interface CapitalContributionDto {
  id: number;
  partnerId: number;
  partnerName: string;
  /** Data do aporte (`"yyyy-MM-ddT00:00:00"`, calendário de Brasília). */
  contributionDate: string;
  amount: number;
  notes?: string | null;
  createdAt: string;
  /** Nome de quem lançou. */
  createdBy?: string | null;
  /** A conta da carteira (`CAPITAL_CONTRIBUTION_DESTINATION`), pelo NOME na resposta. */
  destination?: EnumValue;
  /** "Capital de Giro" ou "Custos do mês". */
  destinationName?: string;
  /**
   * A compra paga com aporte deste sócio (29/11/2026). Presente, a linha É a
   * compra: só leitura (o `id` vem zero) — quem muda é a compra.
   */
  purchaseId?: number | null;
}

/** Corpo do `POST` e do `PUT /CapitalContributions`. */
export interface SaveCapitalContributionPayload {
  /** Sócio ATIVO na hora de lançar. */
  partnerId: number;
  /** `"yyyy-MM-dd"` — data de calendário, nunca `toISOString()`. */
  contributionDate: string;
  /** Maior que zero. */
  amount: number;
  /** Para quê, até 300 caracteres. */
  notes?: string | null;
  /** A conta da carteira (`CAPITAL_CONTRIBUTION_DESTINATION`). Ausente é Capital de Giro. */
  destination?: number;
}

/**
 * Para qual conta da carteira vai o aporte (29/11/2026). Na resposta chega pelo
 * NOME (`"WorkingCapital"`): leia com `enumCode`.
 */
export const CAPITAL_CONTRIBUTION_DESTINATION = {
  WorkingCapital: 1,
  Costs: 2,
} as const;

/** De onde saiu o dinheiro da compra (29/11/2026). Na resposta chega pelo NOME. */
export const PURCHASE_FUNDING_SOURCE = {
  Cash: 1,
  PartnerContribution: 2,
} as const;

/** O tipo do custo variável do mês (29/11/2026). Na resposta chega pelo NOME. */
export const EXPENSE_CATEGORY = {
  Supplies: 1,
  Occasional: 2,
} as const;

/** Um custo variável lançado no mês (carteira, 29/11/2026). */
export interface ExpenseDto {
  id: number;
  /** `"yyyy-MM-ddT00:00:00"`, calendário de Brasília. */
  expenseDate: string;
  /** `EXPENSE_CATEGORY`, pelo nome. */
  category: EnumValue;
  /** "Insumo" ou "Eventual". */
  categoryName: string;
  description: string;
  amount: number;
  notes?: string | null;
  createdAt: string;
  createdBy?: string | null;
}

/** `GET /Expenses?month=yyyy-MM`. */
export interface ExpensesMonthDto {
  month: string;
  /** Mês fechado: não aceita lançar, alterar nem excluir. */
  isClosed: boolean;
  total: number;
  suppliesTotal: number;
  occasionalTotal: number;
  items: ExpenseDto[];
}

/** Corpo do `POST` e do `PUT /Expenses`. */
export interface SaveExpensePayload {
  /** `"yyyy-MM-dd"`, nunca no futuro. */
  expenseDate: string;
  /** `EXPENSE_CATEGORY`. */
  category: number;
  /** Até 150 caracteres. */
  description: string;
  /** Maior que zero. */
  amount: number;
  notes?: string | null;
}

/** Um reinvestimento: do lucro disponível para o Capital de Giro (29/11/2026). */
export interface ReinvestmentDto {
  id: number;
  reinvestmentDate: string;
  amount: number;
  notes?: string | null;
  createdAt: string;
  createdBy?: string | null;
}

/** `GET /Reinvestments?month=yyyy-MM`. */
export interface ReinvestmentsMonthDto {
  month: string;
  isClosed: boolean;
  total: number;
  items: ReinvestmentDto[];
}

/** Corpo do `POST` e do `PUT /Reinvestments`. Até o lucro disponível do mês. */
export interface SaveReinvestmentPayload {
  /** `"yyyy-MM-dd"`, nunca no futuro. */
  reinvestmentDate: string;
  amount: number;
  notes?: string | null;
}

/** Uma conferência de caixa (29/11/2026): o contado contra o previsto. */
export interface CashCountDto {
  id: number;
  /** Instante da contagem, no horário da loja (sem fuso). */
  countedAt: string;
  drawerAmount: number;
  bankAmount: number;
  cardReceivableAmount: number;
  /** Gaveta + banco + maquininha. */
  countedTotal: number;
  /** O previsto, congelado na contagem. */
  expectedAmount: number;
  fixedCostsPaidAmount: number;
  paidFixedCostIds: number[];
  /** Contado − previsto: positivo é sobra, negativo é falta. */
  adjustmentAmount: number;
  notes?: string | null;
  createdBy?: string | null;
  /** Só a última de um mês aberto. */
  canDelete: boolean;
}

/** `GET /CashCounts?month=yyyy-MM`. */
export interface CashCountsMonthDto {
  month: string;
  isClosed: boolean;
  /** Soma dos ajustes do mês — o que entrou na carteira. */
  adjustmentsTotal: number;
  /** Da mais recente para a mais antiga. */
  items: CashCountDto[];
}

/** Um custo fixo do mês na conferência. */
export interface CashCountFixedCostDto {
  fixedCostId: number;
  name: string;
  /** O valor do mês. */
  amount: number;
  /** Marcado como pago na última conferência do mês. */
  paidInLastCount: boolean;
}

/**
 * `GET /CashCounts/expected`: o previsto de agora. O previsto da contagem é
 * `expectedBeforeFixedCosts` menos os fixos marcados como pagos.
 */
export interface CashCountExpectedDto {
  canCount: boolean;
  /** Por que não dá para conferir agora (mês anterior sem fechamento, mês fechado). */
  blockedReason?: string | null;
  month: string;
  openingBalance: number;
  revenue: number;
  contributions: number;
  purchasesPaid: number;
  /** Custos lançados mais as taxas de cartão. */
  variableCosts: number;
  previousAdjustments: number;
  expectedBeforeFixedCosts: number;
  fixedCosts: CashCountFixedCostDto[];
}

/** Corpo do `POST /CashCounts`. O instante e o previsto são do servidor. */
export interface SaveCashCountPayload {
  drawerAmount: number;
  bankAmount: number;
  cardReceivableAmount: number;
  paidFixedCostIds: number[];
  /** Obrigatório quando falta mais de R$ 1,00. */
  notes?: string | null;
}

/** `GET /CapitalContributions?month=yyyy-MM`: os aportes do mês e o total. */
export interface CapitalContributionsMonthDto {
  /** "yyyy-MM". */
  month: string;
  /** O mês já tem fechamento: aporte nele não é lançado, alterado nem excluído. */
  isClosed: boolean;
  total: number;
  items: CapitalContributionDto[];
}

/** Acumulado de um sócio desde a abertura — informativo. */
export interface CapitalContributionPartnerTotalDto {
  partnerId: number;
  partnerName: string;
  total: number;
  count: number;
}

/**
 * Faixa de compras do mês (enum `PurchaseBand` do backend).
 *
 * Na resposta chega pelo NOME (`"Green"`): leia com `enumCode(valor, PURCHASE_BAND)`.
 * A comparação de uma compra simulada com as linhas é `purchaseBandFor`, do
 * `@workspace/core`.
 */
export const PURCHASE_BAND = {
  Green: 1,
  Yellow: 2,
  Red: 3,
} as const;

export type PurchaseBandCode = (typeof PURCHASE_BAND)[keyof typeof PURCHASE_BAND];

/**
 * `GET /PurchaseBudget?month=yyyy-MM`: a faixa de compras do mês (seção 2 do
 * plano). Os símbolos são os do plano: S saldo inicial, A aportes, V vendas
 * líquidas, C custo das vendas, K compras pagas, F custos fixos.
 */
export interface PurchaseBudgetDto {
  /** "yyyy-MM". */
  month: string;
  periodStart: string;
  periodEnd: string;
  isCurrentMonth: boolean;
  /** O mês já tem fechamento. */
  isClosedMonth: boolean;
  /** O mês anterior não foi fechado no fluxo novo: S fica fora (zero). */
  isProvisional: boolean;
  /** Qual mês falta fechar ("yyyy-MM"), quando provisória. */
  pendingClosingMonth?: string | null;
  /** S — zero quando provisória. */
  openingBalance: number;
  /** A. */
  contributions: number;
  /** S + A. */
  availableBalance: number;
  /** V. */
  revenue: number;
  /** C. */
  costOfSales: number;
  /** K. */
  purchasesPaid: number;
  /** Compras Pendentes COM valor — o "planejado", fora de K. */
  purchasesPlanned: number;
  /** Quantas Pendentes não têm valor e por isso ficam fora do planejado. */
  plannedWithoutValueCount: number;
  /** F. */
  fixedCosts: number;
  /** C + S + A. */
  greenLimit: number;
  /** V + S + A − F. */
  redLimit: number;
  /** Linha verde − K (negativo quando já passou). */
  greenRoom: number;
  /** Linha vermelha − K (negativo quando já passou). */
  redRoom: number;
  /** A faixa (`PURCHASE_BAND`). */
  band: EnumValue;
  /** A faixa se as pendentes com valor forem compradas. */
  bandIfPlannedBought: EnumValue;
  /** Sem S + A a faixa seria pior: a tela diz "com saldo" ou "com aporte". */
  reliesOnBalance: boolean;
  /** Estoque de hoje a custo. */
  stockValueAtCost: number;
  /** Dias de estoque; ausente sem custo vendido nos últimos 90 dias. */
  stockDays?: number | null;

  // ---- carteira (29/11/2026). A conta é `WalletRules` no backend; `greenRoom`
  // é o Capital de Giro e `redRoom`, o saldo calculado.
  /** CG₀: quanto do saldo que abriu o mês é Capital de Giro. */
  openingWorkingCapital: number;
  /** L₀: quanto do saldo que abriu o mês é lucro retido. */
  openingRetainedProfit: number;
  /** A_G: aportes no Capital de Giro (inclui as compras pagas com aporte). */
  contributionsToWorkingCapital: number;
  /** A_C: aportes nos custos do mês. */
  contributionsToCosts: number;
  /** Parcela de A_G que são compras pagas com aporte de sócio. */
  purchaseFundedContributions: number;
  /** R: reinvestimentos do mês. */
  reinvestments: number;
  /** Custos variáveis lançados no mês. */
  expenses: number;
  /** Taxas de cartão das vendas do mês. */
  cardFees: number;
  /** X = custos variáveis lançados + taxas de cartão. */
  variableCosts: number;
  /** V − C. */
  grossProfit: number;
  /** Capital de Giro: o que ainda pode ir para compras; negativo quando passou da cota. */
  workingCapital: number;
  /** Compras acima da cota: o que saiu do lucro. */
  overPurchase: number;
  /** Custos do mês: fixos inteiros + variáveis. */
  costs: number;
  costsCovered: number;
  costsUncovered: number;
  /** Ajustes das conferências de caixa do mês (contado − previsto); já estão no lucro e no saldo calculado. */
  cashAdjustments: number;
  /** Lucro disponível: zero enquanto não cobre recompras e custos. */
  availableProfit: number;
  /** O que o fechamento vai calcular se nada mais acontecer. */
  calculatedBalance: number;
}

export interface AuthSession {
  user: UserDto;
  token: TokenDto;
}

export interface ApiResponse<T> {
  data: T | null;
  response: Response;
}

// ---------------------------------------------------------------------------
// Desempenho da loja — resumo consumido pela modal do PDV e pelo painel.
// Contrato do backend em Uaus.Backend.Api, DashboardService.Performance.cs.
// ---------------------------------------------------------------------------

/** Faturamento de um dia específico. */
export interface PerformanceDayDto {
  /** Data do dia, em ISO. */
  date: string;
  revenue: number;
  salesCount: number;
  averageTicket: number;
}

/**
 * Acumulado de um período contra o anterior equivalente.
 *
 * O anterior é recortado no MESMO avanço pelo servidor: comparar os dez dias
 * corridos do mês atual com os trinta e um dias fechados do anterior mostraria
 * uma queda que é só o calendário.
 */
export interface PerformanceRangeDto {
  revenue: number;
  salesCount: number;
  previousRevenue: number;
  /**
   * Variação percentual sobre o anterior.
   *
   * Ausente quando não houve base de comparação — "não há com o que comparar" é
   * diferente de "não variou", e a tela precisa distinguir os dois.
   *
   * **Chega `undefined`, não `null`.** O backend serializa com
   * `WhenWritingNull`, então o campo nulo é OMITIDO do JSON. Declarar só
   * `number | null` fazia o TypeScript garantir ao consumidor uma coisa que não
   * é verdade, e a tela de Desempenho do PDV ficou preta por causa de um
   * `=== null` que nunca dava true. Compare com `== null` ou use `??`.
   */
  changePercentage?: number | null;
}

/** Um dia da semana com as duas semanas sobrepostas. */
export interface WeekdayComparisonDto {
  /** 0 = segunda … 6 = domingo. A semana da loja começa na segunda. */
  weekday: number;
  date: string;
  revenue: number;
  previousRevenue: number;
  /**
   * O dia ainda não aconteceu nesta semana.
   *
   * Separa "vendeu zero" de "ainda não chegou" — sem isso o gráfico desenha os
   * dias futuros como queda a zero.
   */
  isFuture: boolean;
}

/** Uma hora do dia corrente no resumo do balcão — sem lucro, como o resto dele. */
export interface PerformanceHourDto {
  /** Hora do relógio da loja, de 0 a 23. */
  hour: number;
  revenue: number;
  salesCount: number;
}

/**
 * Resumo de desempenho da loja.
 *
 * A comparação é com o último dia que teve VENDA, não com ontem: numa segunda o
 * dia anterior é o domingo fechado, e a variação seria sempre +100%.
 *
 * Não traz custo, lucro nem margem: é o resumo que o balcão mostra.
 */
export interface StorePerformanceDto {
  referenceDate: string;
  /** Momento em que o servidor respondeu, para a tela mostrar a hora do dado. */
  serverTime: string;
  today: PerformanceDayDto;
  /**
   * Ausente quando a loja nunca vendeu antes de hoje.
   *
   * Chega `undefined`, não `null` — ver a nota em `changePercentage`.
   */
  previousSalesDay?: PerformanceDayDto | null;
  week: PerformanceRangeDto;
  month: PerformanceRangeDto;
  /**
   * Fora da tela desde 10/2026 (a modal passou a mostrar `hours`). Segue na
   * resposta para o caixa que ainda roda o build antigo, guardado no service
   * worker, não quebrar.
   */
  weekdayComparison: WeekdayComparisonDto[];
  /** Faturamento de hoje hora a hora, sempre as 24 horas (0 a 23). */
  hours: PerformanceHourDto[];
  /**
   * O mês corrente dia a dia, do dia 1 ao último, com a observação do dono quando
   * houver (20/12/2026). Opcional: uma API anterior à mudança não o manda, e a
   * modal esconde o gráfico em vez de quebrar.
   */
  monthDays?: PerformanceMonthDayDto[];
}

/** Um dia do mês corrente no resumo do balcão — sem lucro, como o resto dele. */
export interface PerformanceMonthDayDto {
  /** Dia do mês, de 1 a 31. */
  day: number;
  revenue: number;
  salesCount: number;
  /** Falso nos dias que ainda não chegaram: não são dias de venda zero. */
  hasHappened: boolean;
  /** Observação do dono sobre o dia. Omitida quando não há (a API não manda `null`). */
  note?: string | null;
}

/**
 * Observação do dono sobre um dia da loja ("fomos a Maringá repor estoque").
 * Uma por data; aparece no gráfico "Faturamento por dia" da dashboard.
 */
export interface DailyNoteDto {
  /** Dia do calendário, `yyyy-MM-dd`, sem fuso. */
  date: string;
  text: string;
  updatedAt?: string | null;
}

/** Corpo do `PUT /DailyNotes/{date}`. Texto vazio apaga a nota. */
export interface SaveDailyNotePayload {
  text: string;
}

// ---------------------------------------------------------------------------
// Cupons de desconto e campanhas
//
// Contrato em PLANO-CUPONS-CAMPANHAS.md (raiz do repositório) e nos DTOs do
// backend (Uaus.Application/DTOs/Coupons|Campaigns|Pdv).
//
// INSTANTE, NÃO DATA. `validFrom`, `validUntil`, `startsAt`, `endsAt`,
// `windowStart`, `windowEnd` e `day` viajam como DateTime serializado sem fuso
// ("2026-09-30T23:59:59"). Nunca reduza um deles a "2026-09-30" para depois
// fazer `new Date("2026-09-30")`: a string só-data é interpretada como UTC e,
// no Brasil, volta um dia — o cupom apareceria vencendo na véspera do que o
// administrador salvou (armadilha 2 do CLAUDE.md). Para montar um instante a
// partir de um `Date` do calendário, formate os componentes locais à mão
// (`toDateKey` do `@workspace/core` + a hora escolhida), nunca `toISOString()`.
// ---------------------------------------------------------------------------

/** Cupom de desconto como o painel administrativo o exibe. */
export interface CouponDto {
  id: number;
  createdAt: string;
  updatedAt?: string | null;
  /** Código do panfleto, sempre em maiúsculas (`^[A-Z0-9-]{3,30}$`). */
  code: string;
  /** Texto curto que sai impresso no comprovante ao lado do código. */
  description?: string | null;
  /** Enum CouponDiscountType — pode vir como número ou nome; use `enumCode`. */
  discountType: EnumValue;
  /** Percentual (1 a 100) ou reais, conforme `discountType`. */
  discountValue: number;
  /**
   * Compra mínima para o cupom valer, em reais. **Ausente/nulo = sem mínimo** — o
   * backend omite o campo nulo do JSON, então compare com `== null`.
   */
  minimumPurchaseAmount?: number | null;
  /** Início da vigência, inclusivo. Instante — leia a nota do topo da seção. */
  validFrom: string;
  /** Fim da vigência, inclusivo. Ausente = sem prazo. */
  validUntil?: string | null;
  /**
   * Teto de resgates como está gravado. **Zero significa ILIMITADO**, nunca
   * "zero usos" — negativos já chegam normalizados para 0. Para exibir, prefira
   * `remainingUses`, que não obriga a tela a conhecer esta convenção.
   */
  usageLimit: number;
  /** Resgates consumidos. É cache; a verdade é o livro-razão (ver `reconcileCoupon`). */
  redeemedCount: number;
  /**
   * Usos restantes. **Ausente/nulo = ILIMITADO**, e é por isso que o campo é
   * anulável em vez de trazer 0: cupom sem teto e cupom esgotado são situações
   * opostas no balcão, e representar as duas com o mesmo 0 faria a tela avisar
   * "esgotado" justamente no cupom que nunca esgota. Compare com `== null`.
   */
  remainingUses?: number | null;
  isActive: boolean;
  /** Campanha que fornece o questionário. Ausente = cupom sem perguntas. */
  campaignId?: number | null;
  /** Nome da campanha já resolvido, para a coluna da listagem não fazer uma chamada por linha. */
  campaignName?: string | null;
  /**
   * O cupom está associado ao programa de fidelidade LIGADO (01/10/2026): a tela
   * mostra o selo "Gerenciado pelo programa de fidelidade" e não oferece editar,
   * desativar nem excluir — o servidor recusaria. Desligado o programa, a
   * associação não trava. Ausente num backend anterior.
   */
  managedByLoyalty?: boolean;
  /**
   * Algum cliente tem prêmio deste cupom para trocar: edita-se, mas sem mudar
   * código, tipo, valor e teto, e sem desativar nem excluir — o direito é do
   * cliente.
   */
  hasPendingLoyaltyRewards?: boolean;
}

/**
 * Conferência entre o contador de uso do cupom e o livro-razão de resgates.
 *
 * `redeemedCount` é cache mantido por um UPDATE condicional dentro da transação
 * da venda; as linhas de resgate são o fato. Em operação normal batem — e sem
 * este retrato qualquer divergência só é vista e só é corrigida com SQL manual
 * em produção.
 */
export interface CouponReconciliationDto {
  couponId: number;
  code: string;
  /** O contador gravado no cupom. */
  redeemedCount: number;
  /** Resgates NÃO estornados no livro-razão. */
  activeRedemptions: number;
  /**
   * `redeemedCount − activeRedemptions`. Zero é o esperado. Positivo = o cupom
   * está valendo menos do que deveria; negativo = está valendo mais do que a
   * campanha pagou.
   */
  difference: number;
  /** Atalho de leitura: `difference` é zero. */
  isBalanced: boolean;
}

/** Alternativa de resposta de uma pergunta da campanha (conjunto fechado, nunca texto livre). */
export interface CampaignQuestionOptionDto {
  id: number;
  /** Texto do botão no balcão; é copiado para o snapshot do resgate. */
  label: string;
  /** Ordem de exibição dentro da pergunta. */
  sortOrder: number;
}

/** Uma pergunta do questionário da campanha, como o editor do admin a recebe. */
export interface CampaignQuestionDto {
  id: number;
  /** Texto exibido no balcão; vira `question_label_snapshot` no resgate. */
  label: string;
  sortOrder: number;
  /** Resposta obrigatória para aplicar o cupom. */
  isRequired: boolean;
  /** Alternativas ativas, ordenadas. Sempre pelo menos duas e no máximo oito. */
  options: CampaignQuestionOptionDto[];
}

/** Campanha de marketing como o painel administrativo a exibe. */
export interface CampaignDto {
  id: number;
  createdAt: string;
  updatedAt?: string | null;
  name: string;
  description?: string | null;
  /** Início do período, inclusivo. Instante — leia a nota do topo da seção. */
  startsAt: string;
  /** Fim do período, inclusivo. Ausente = em aberto. */
  endsAt?: string | null;
  /**
   * Campanha inativa deixa de apresentar o questionário no balcão, mas NÃO
   * invalida os cupons ligados a ela: quem decide dinheiro é a vigência do cupom.
   */
  isActive: boolean;
  /**
   * Valor do vale de volta que o caixa entrega nesta campanha (06/12/2026).
   * Nulo = a campanha não entrega vale. O vale é papel; o resgate é um cupom
   * comum (o VOLTA5), que não sabe deste campo.
   */
  voucherValue?: number | null;
  /**
   * Compra a partir da qual o caixa é LEMBRADO do vale. Lembrete, não trava: o
   * operador pode entregar abaixo dele. Nulo com vale = qualquer compra.
   */
  voucherMinimumPurchase?: number | null;
  /**
   * O cupom que resgata o vale (o VOLTA5), escolhido no bloco "Vale de volta"
   * (07/12/2026). É dele que o PDV tira o prazo e a compra mínima que o
   * operador fala ao cliente. Nulo = o caixa diz só "na próxima compra".
   */
  voucherCouponId?: number | null;
  /**
   * Questionário ordenado, sem as perguntas excluídas logicamente.
   *
   * Só vem preenchido na consulta por ID; a LISTAGEM devolve sempre `[]` porque
   * a tabela do admin não lê pergunta nenhuma e carregá-las custaria duas
   * consultas extras por página.
   */
  questions: CampaignQuestionDto[];
}

/** Uma alternativa de resposta na consulta do balcão. */
export interface CouponLookupQuestionOptionDto {
  optionId: number;
  label: string;
}

/** Uma pergunta já resolvida para o balcão — o PDV não sabe que veio de uma campanha. */
export interface CouponLookupQuestionDto {
  questionId: number;
  label: string;
  isRequired: boolean;
  /** Sempre de duas a oito alternativas; no balcão viram botões grandes, sem teclado. */
  options: CouponLookupQuestionOptionDto[];
}

/**
 * Resposta do `GET /Pdv/coupons/{code}`: o que o balcão precisa para aplicar o
 * cupom e, quando houver, o questionário a apresentar.
 *
 * **ESTA CONSULTA NÃO RESERVA NADA.** Nenhum uso é debitado, nenhuma linha é
 * travada. `remainingUses` é leitura do instante, boa para mostrar na tela e
 * nada mais — o gate real é o UPDATE condicional na gravação da venda. Tratar
 * esta resposta como reserva faria dois caixas acharem que têm o último uso, e
 * os dois teriam, porque nada foi reservado.
 *
 * **Não devolve valor em reais** de propósito: o abatimento sai de
 * `computeDiscount` do `@workspace/core` sobre o carrinho, que muda a cada item
 * bipado. Congelar o valor aqui deixaria o desconto estagnado quando o operador
 * acrescentasse um produto depois de aplicar o cupom.
 *
 * **Não diz de onde as perguntas vieram** — não existe `campaignId` aqui, nem no
 * payload da venda, nem na fila offline. O servidor fotografa a campanha na
 * gravação, e é isso que mantém offline, fila, idempotência e comprovante
 * estáveis a qualquer evolução do modelo de campanha.
 */
export interface CouponLookupDto {
  couponId: number;
  /** Código normalizado, como está gravado — sempre em maiúsculas. */
  code: string;
  description?: string | null;
  /** Enum CouponDiscountType — pode vir como número ou nome; use `enumCode`. */
  discountType: EnumValue;
  /** Percentual (1 a 100) ou reais, conforme `discountType`. */
  discountValue: number;
  /**
   * Compra mínima para o cupom valer, em reais. **Ausente/nulo = sem mínimo.** A
   * consulta não recusa por ele: o carrinho ainda pode crescer, e o PDV mostra
   * quanto falta.
   */
  minimumPurchaseAmount?: number | null;
  /** Fim da vigência, inclusivo. Ausente = sem prazo. Instante, nunca data pura. */
  validUntil?: string | null;
  /** Usos restantes agora. **Ausente/nulo = ILIMITADO.** Não é reserva nem promessa. */
  remainingUses?: number | null;
  /**
   * Há pergunta OBRIGATÓRIA a responder antes de aplicar o cupom. Falso quando
   * não há campanha, quando ela está inativa, quando o instante corrente está
   * fora do período dela, ou quando todas as perguntas são opcionais.
   */
  requiresAnswers: boolean;
  /**
   * Questionário a apresentar, na ordem do editor. Vazio quando o cupom não tem
   * campanha, quando a campanha está inativa ou quando o instante corrente está
   * fora do período dela — e nesse caso o desconto continua valendo: vigência da
   * CAMPANHA decide apenas se as perguntas aparecem; quem decide dinheiro é a
   * vigência do CUPOM.
   */
  questions: CouponLookupQuestionDto[];
}

/**
 * Métricas de um conjunto de vendas no intervalo da campanha.
 *
 * É a forma do DENOMINADOR do relatório: as vendas da loja inteira no mesmo
 * intervalo. Sem esse grupo de controle, "a campanha funcionou" é afirmação sem
 * comparação — R$ 18 mil podem ser 15% de um mês bom ou 90% de um mês morto.
 */
export interface CampaignReportTotalsDto {
  /** Vendas não canceladas do recorte. */
  salesCount: number;
  revenue: number;
  /** Lucro dos itens menos o desconto das vendas — mesma fórmula do Dashboard. */
  profit: number;
  averageTicket: number;
  /** Margem sobre o faturamento, em pontos percentuais. */
  marginPercentage: number;
}

/** Métricas das vendas que usaram um cupom da campanha (resgate não estornado). */
export interface CampaignReportCampaignTotalsDto extends CampaignReportTotalsDto {
  /**
   * Reais abatidos pelos cupons — o custo da ação. É PARCELA do desconto de
   * cabeçalho, nunca uma adição: não some com `discount` da venda.
   */
  couponDiscount: number;
}

/** Quanto da loja a campanha moveu no intervalo dela, em pontos percentuais. */
export interface CampaignReportShareDto {
  salesPercentage: number;
  revenuePercentage: number;
  profitPercentage: number;
}

/**
 * Um dia da série comparativa. Dias sem movimento vêm com zero em vez de
 * faltarem, senão o gráfico emenda o dia 3 no dia 7 e uma semana parada vira
 * uma reta ascendente.
 */
export interface CampaignReportDailyPointDto {
  /** Dia-calendário à meia-noite, como instante ("2026-09-01T00:00:00"). */
  day: string;
  redemptions: number;
  campaignRevenue: number;
  /** Faturamento de TODAS as vendas da loja no dia — o denominador. */
  periodRevenue: number;
}

/**
 * Desempenho de um cupom dentro da campanha. O código exibido é o SNAPSHOT do
 * resgate — o que estava impresso no panfleto —, e continua legível mesmo se o
 * cupom tiver sido excluído do cadastro depois.
 */
export interface CampaignReportCouponDto {
  couponId: number;
  code: string;
  redemptions: number;
  revenue: number;
  couponDiscount: number;
}

/** Uma alternativa na distribuição de respostas. A agregação é por id; o rótulo é o do snapshot. */
export interface CampaignReportQuestionOptionDto {
  optionId: number;
  label: string;
  count: number;
  /** Participação sobre quem respondeu ESTA pergunta. */
  percentage: number;
  revenue: number;
  averageTicket: number;
}

/** Distribuição das respostas de uma pergunta. Só aparecem as alternativas escolhidas. */
export interface CampaignReportQuestionDto {
  questionId: number;
  /** Texto da pergunta como o operador leu no balcão (snapshot). */
  label: string;
  /** Resgates que responderam esta pergunta — menor que o total quando ela é opcional. */
  answered: number;
  options: CampaignReportQuestionOptionDto[];
}

/**
 * Relatório de uma campanha: o que ela moveu contra o que a loja fez no MESMO
 * intervalo.
 *
 * O recorte é sempre o intervalo da campanha (até agora quando o fim está em
 * aberto). Cupom vinculado a campanha encerrada continua valendo e o resgate
 * segue atribuído a ela, mas fica FORA deste relatório: não há denominador para
 * um dia em que a campanha não estava no ar, e incluí-lo produziria
 * participação acima de 100% da loja. Vendas canceladas ficam fora de tudo.
 */
export interface CampaignReportDto {
  campaignId: number;
  campaignName: string;
  startsAt: string;
  /** Ausente = campanha em aberto; os números vão até agora. */
  endsAt?: string | null;
  /** Resgates válidos — os que sustentam todos os valores em dinheiro. */
  redemptions: number;
  /** Estornados por cancelamento ou remoção do cupom na reedição; saem do faturamento. */
  reversed: number;
  /**
   * Resgates que entraram com o limite já esgotado, sempre pela fila offline.
   * Diferente de zero significa que a ação custou mais que o orçamento previa —
   * o backend nunca recusa venda já paga por causa do cupom.
   */
  overLimit: number;
  /** Resgates cujo snapshot não bate com a definição atual do cupom (editado no meio do caminho). */
  definitionDrift: number;
  campaign: CampaignReportCampaignTotalsDto;
  /** Todas as vendas da loja no mesmo intervalo — o grupo de controle. */
  period: CampaignReportTotalsDto;
  share: CampaignReportShareDto;
  daily: CampaignReportDailyPointDto[];
  coupons: CampaignReportCouponDto[];
  questions: CampaignReportQuestionDto[];
}

/**
 * Uma campanha no comparativo: o mesmo relatório achatado numa linha, para o
 * gráfico de barras e para a exportação em CSV.
 *
 * **Cada linha tem a própria janela.** Campanhas de meses diferentes têm
 * denominadores diferentes, e é por isso que os percentuais existem: R$ 30 mil
 * em dezembro e R$ 30 mil em fevereiro não são o mesmo resultado, mas 12% da
 * loja e 25% da loja são comparáveis.
 */
export interface CampaignComparisonRowDto {
  campaignId: number;
  campaignName: string;
  /** Início da campanha como cadastrado. */
  startsAt: string;
  /** Fim da campanha como cadastrado. Ausente = em aberto. */
  endsAt?: string | null;
  /**
   * Início do intervalo EFETIVAMENTE medido: a interseção da campanha com o
   * filtro de período. Viaja no DTO porque o CSV é lido fora do sistema, meses
   * depois — faturamento sem a janela ao lado é número que ninguém reproduz.
   */
  windowStart: string;
  /** Fim do intervalo medido, inclusivo. Nunca ausente: campanha em aberto é medida até agora. */
  windowEnd: string;
  redemptions: number;
  reversed: number;
  /** Vendas com cupom da campanha. Igual a `redemptions`: um cupom por venda. */
  salesCount: number;
  revenue: number;
  /** Lucro já líquido do rateio do cupom e do desconto manual. */
  profit: number;
  couponDiscount: number;
  averageTicket: number;
  marginPercentage: number;
  periodSalesCount: number;
  /** Faturamento da loja inteira na janela — o denominador desta linha. */
  periodRevenue: number;
  periodProfit: number;
  salesPercentage: number;
  revenuePercentage: number;
  profitPercentage: number;
}

/**
 * Dados enviados ao criar/editar um cupom (`SaveCouponRequest` do backend).
 *
 * O código é normalizado no servidor (`trim` + maiúsculas), mas mandá-lo já
 * canônico evita a surpresa de digitar "verao26" e ver "VERAO26" gravado.
 */
export interface SaveCouponPayload {
  code: string;
  description?: string | null;
  /** Nunca envie `None` (0): o backend recusa com 400. */
  discountType: CouponDiscountTypeCode;
  /** Maior que zero; até 100 quando o tipo é percentual. */
  discountValue: number;
  /** Compra mínima em reais, maior que zero, ou `null` para cupom sem mínimo. */
  minimumPurchaseAmount?: number | null;
  /** Instante "yyyy-MM-ddTHH:mm:ss", sem `Z`. Obrigatório. */
  validFrom: string;
  /** Instante ou null/omitido para cupom sem prazo. Deve ser >= `validFrom`. */
  validUntil?: string | null;
  /**
   * Teto de resgates. **0 = ILIMITADO** (negativo é normalizado para 0 no
   * servidor). Campo vazio no formulário vira 0 com `parseAmountOrNull`, nunca
   * `parseAmount`, que devolveria `NaN` e mandaria lixo ao servidor.
   */
  usageLimit: number;
  isActive: boolean;
  /** Campanha que fornece o questionário, ou null para cupom sem perguntas. */
  campaignId?: number | null;
}

/** Uma alternativa no salvamento do questionário. Sem `id` (ou com 0) o servidor cria. */
export interface SaveCampaignQuestionOptionPayload {
  id?: number | null;
  label: string;
  sortOrder: number;
}

/** Uma pergunta no salvamento do questionário. Precisa de 2 a 8 opções ativas. */
export interface SaveCampaignQuestionPayload {
  id?: number | null;
  label: string;
  sortOrder: number;
  isRequired: boolean;
  options: SaveCampaignQuestionOptionPayload[];
}

/**
 * Dados enviados ao criar/editar uma campanha (`SaveCampaignRequest` do backend).
 *
 * **`questions` é o estado final desejado, nunca um delta.** O servidor faz
 * upsert por id dentro de uma transação: com id atualiza, sem id cria, e o que
 * NÃO vier na lista é excluído logicamente. Mandar só as perguntas alteradas
 * apagaria todas as outras — e as respostas já gravadas continuariam apontando
 * para elas, porque a exclusão é lógica.
 *
 * Limites impostos pelo servidor: no máximo 6 perguntas, de 2 a 8 opções cada,
 * rótulos distintos dentro da mesma pergunta. É fila de caixa, não formulário de
 * pesquisa.
 */
export interface SaveCampaignPayload {
  name: string;
  description?: string | null;
  /** Instante "yyyy-MM-ddTHH:mm:ss", sem `Z`. Obrigatório. */
  startsAt: string;
  /** Instante ou null/omitido para período em aberto. Deve ser >= `startsAt`. */
  endsAt?: string | null;
  isActive: boolean;
  questions: SaveCampaignQuestionPayload[];
  /** Vale de volta (ver `CampaignDto.voucherValue`). Nulo/omitido = sem vale. De R$ 0,01 a R$ 500. */
  voucherValue?: number | null;
  /** Compra que dispara o lembrete do vale. Descartada pelo servidor sem `voucherValue`. */
  voucherMinimumPurchase?: number | null;
  /**
   * O cupom que resgata o vale. Tem de ser de valor fixo e ligado a ESTA
   * campanha (o servidor recusa outro); descartado pelo servidor sem `voucherValue`.
   */
  voucherCouponId?: number | null;
}

/**
 * O que o carrinho do PDV lembra antes do pagamento (`GET /Pdv/reminders`,
 * 06/12/2026): o cartão fidelidade e o vale de volta da campanha vigente.
 *
 * O PDV guarda a resposta no aparelho e continua lembrando sem internet — o
 * lembrete vale antes do pagamento, quando o carimbo ainda pode entrar.
 */
export interface PdvRemindersDto {
  /** O programa de fidelidade está ligado. */
  loyaltyActive: boolean;
  /** A compra mínima para ganhar carimbo, a mesma regra do servidor. */
  stampMinimum: number;
  /**
   * Carimbos de um cartão (10/12/2026). Este e os três abaixo desenham a
   * pergunta "Quer o cartão fidelidade?" do FINALIZAR. Opcionais porque a cópia
   * guardada no aparelho antes dessa data não os tem: sem eles a pergunta
   * aparece sem o cartão desenhado.
   */
  stampsPerCard?: number;
  /** Em que carimbo cai o primeiro prêmio de um cartão novo: o do meio, ou o último. */
  firstRewardAt?: number;
  /** Valor fixo ou porcentagem, pela regra de agora. A API manda o nome ("Amount"); leia com `enumCode`. */
  firstRewardType?: EnumValue;
  firstRewardValue?: number;
  /** O vale da campanha vigente; nulo quando nenhuma entrega vale agora. */
  voucher?: PdvVoucherReminderDto | null;
}

/** O vale de volta da campanha vigente, como o caixa o lembra e o registra. */
export interface PdvVoucherReminderDto {
  campaignId: number;
  campaignName: string;
  /** O valor do vale de papel. */
  value: number;
  /** Compra a partir da qual o caixa é lembrado. Zero = qualquer compra. */
  minimumPurchase: number;
  /** Até quando a campanha entrega vale (instante sem fuso). Nulo = em aberto. */
  endsAt?: string | null;
  /**
   * Desde quando o vale pode ser usado: o início do cupom que o resgata (07/12/2026).
   * Ausente quando nenhum cupom do vale está ligado à campanha.
   */
  redeemFrom?: string | null;
  /** Até quando o vale pode ser usado (o fim do cupom). Ausente = sem prazo ou sem cupom. */
  redeemUntil?: string | null;
  /** A compra mínima para USAR o vale (a do cupom); `minimumPurchase` é a que o ganha. Ausente = sem mínimo ou sem cupom. */
  redeemMinimumPurchase?: number | null;
}

// ---------------------------------------------------------------------------
// Payloads de escrita
//
// Nove mutations recebiam `data: unknown`, o que anulava a verificação de tipo
// exatamente onde ela mais vale: no que é ENVIADO ao servidor. Campo com nome
// errado ou faltando passava batido no front e voltava como 400 em produção.
//
// Os payloads derivam dos DTOs com Omit dos campos que o servidor gera — assim
// um campo novo no DTO aparece aqui sozinho.
// ---------------------------------------------------------------------------

/** Campos que o servidor preenche e o cliente nunca envia. */
type CamposDoServidor = "id" | "createdAt" | "updatedAt";

export type CreateCategoryPayload = Omit<CategoryDto, CamposDoServidor | "productCount">;
export type UpdateCategoryPayload = CreateCategoryPayload;

/**
 * Cadastro de cliente (01/10/2026). Telefone e CPF vão como o operador digitou:
 * quem normaliza e confere é o servidor, porque o telefone sem DDD depende do DDD
 * padrão da loja. O caixa confere antes com as mesmas regras (`normalizePhone`,
 * `isValidCpf` do `@workspace/core`).
 */
export interface CreateCustomerPayload {
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  address: string | null;
  gender: CustomerGenderCode;
  ageRange: CustomerAgeRangeCode;
  acquisitionChannel: CustomerAcquisitionChannelCode;
  city: string | null;
  /** `yyyy-MM-dd`. */
  birthDate: string | null;
  notes: string | null;
  /** Ausente vale Admin. Ignorado na edição. */
  registrationSource?: CustomerRegistrationSourceCode;
}
export type UpdateCustomerPayload = CreateCustomerPayload;

/**
 * Cadastro de usuário.
 *
 * **Não tem senha nem status de propósito.** Todo cadastro nasce com a senha
 * padrão do sistema e status Pendente, e é a troca no primeiro acesso que
 * promove a conta a Ativo. O campo `password` existia aqui, a modal o pedia, e o
 * servidor o descartava: o administrador entregava ao operador uma senha que o
 * PDV recusava com "Senha inválida!".
 *
 * Não deriva de `UserDto` com `Omit` como os outros payloads porque o DTO tipa
 * `status` como `EnumValue` — o que é certo para LER a resposta e frouxo demais
 * para o que se ENVIA: `status: "ativo"` compilaria e voltaria 400.
 */
export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
}

/** Edição. O status entra aqui; a promoção de Pendente a Ativo, não — ver o README. */
export interface UpdateUserPayload extends CreateUserPayload {
  status: UserStatusCode;
}

/** Troca da própria senha. O alvo é sempre o usuário do token. */
export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

// ---------------------------------------------------------------------------
// Vitrine pública do site (/Storefront) — endpoints ANÔNIMOS.
//
// Estes DTOs são deliberadamente mais pobres que os do admin: o backend projeta
// tipos próprios (DTOs/Storefront) sem custo, estoque, ids internos e
// auditoria, porque o consumidor é visitante não autenticado. Não "complete"
// estes tipos com campos dos DTOs internos — se o campo não está aqui, é
// porque ele não pode sair para o público.
// ---------------------------------------------------------------------------

/** Etiqueta pública exibida no card e no detalhe (só as com `Tag.IsPublic`). */
export interface StorefrontTagDto {
  name: string;
  color: string;
}

/** Imagem da galeria do detalhe, com a URL do S3 já resolvida. */
export interface StorefrontImageDto {
  url: string;
  displayOrder: number;
}

/**
 * Card da vitrine — um por grupo de produto com "Exibir no site" ligado.
 *
 * O card é o GRUPO (`ProductGroup.ShowOnSite`): produto simples é grupo de um;
 * grupo com variações vira um card só com faixa de preço (`price`..`priceMax`).
 */
/**
 * A promoção vigente do grupo, como o site a mostra. Ausente quando não há.
 *
 * **Ela não substitui `price`/`priceMax` do card**, que continuam sendo o preço
 * de TABELA: mudar o significado deles atingiria filtro, ordenação e o card em
 * silêncio. Quem desenha o "de/por" é a tela, com os dois números na mão.
 */
export interface StorefrontPromotionDto {
  /** Enum PromotionType — pode vir como número ou nome; use `enumCode`. */
  type: EnumValue;
  /** O que o cliente paga hoje — menor preço promocional do grupo. */
  price: number;
  /** Maior preço promocional. Ausente quando todas as variações saem pelo mesmo. */
  priceMax?: number | null;
  /**
   * O "de". **Ausente quando o corte é de 5% ou menos** — o corte é do servidor,
   * como a tag de escassez, e abaixo dele o site não tem como imprimir "de
   * R$ 5,00 por R$ 4,90". Compare com `== null`.
   */
  referencePrice?: number | null;
  /**
   * Segundos até a contagem do banner acabar. **Só em Relâmpago**, e ausente
   * quando já zerou. É `min(fim da vigência, hoje às 18h) − agora`: a loja fecha
   * às 18h, e a VIGÊNCIA não é cortada por isso.
   */
  endsInSeconds?: number | null;
  /** Teto de unidades por venda. Ausente = sem limite. */
  maxQuantityPerSale?: number | null;
  /**
   * Fim da VIGÊNCIA, no horário da loja e sem fuso (`2026-11-08T23:59:59`).
   * Ausente = sem data para acabar. Não é a contagem das 18h de `endsInSeconds`:
   * serve ao "Válida até" do banner de destaque do admin (04/11/2026). Leia o dia
   * pelo texto (`slice(0, 10)`), nunca por `new Date`, que o deslocaria fora de
   * Brasília.
   */
  validUntil?: string | null;
}

/**
 * O combo vigente do grupo ("3 por R$ 20", "a partir de 2"), como o site o
 * mostra: um selo abaixo do preço NORMAL (05/10/2026). Não é "de/por" — a
 * unidade avulsa sai pelo preço de tabela. O resumo do selo sai de
 * `describeComboOffer` do `@workspace/core`, a mesma frase do admin e do balcão.
 */
export interface StorefrontComboDto {
  /** Unidades do combo: o "3" de "3 por R$ 20" ou de "a partir de 3". */
  quantity: number;
  /** Enum PromotionDiscountType — preço do kit, percentual ou preço final. Leia com `enumCode`. */
  discountType: EnumValue;
  /** Preço do kit, percentual ou preço por unidade, conforme o tipo. */
  discountValue: number;
  /** Fim da vigência do combo, no horário da loja. Ausente = sem data para acabar. */
  validUntil?: string | null;
}

/**
 * A relâmpago que ocupa o banner da home. No máximo **uma** — o banco garante
 * isso, e o site mostra um banner só.
 */
export interface StorefrontFlashPromotionDto {
  productGroupId: number;
  name: string;
  /** Caminho gravado; passe por `buildPublicImageUrl`. */
  imageUrl?: string | null;
  promotion: StorefrontPromotionDto;
}

export interface StorefrontProductDto {
  productGroupId: number;
  name: string;
  description?: string | null;
  /** Menor preço entre os produtos ativos do grupo. */
  price: number;
  /** Maior preço; ausente quando igual ao `price` (o front esconde o "A partir de"). */
  priceMax?: number | null;
  hasVariations: boolean;
  categoryName: string;
  /** Imagem principal do card; ausente quando o produto não tem foto. */
  imageUrl?: string | null;
  tags: StorefrontTagDto[];
  /**
   * Tag de escassez já resolvida ("Últimas unidades", "Último disponível" ou
   * "Sem estoque"). Chega como NOME do enum; leia com
   * `enumCode(valor, STOREFRONT_STOCK_BADGE)`. Opcional por segurança de versão:
   * um backend anterior responde sem ela.
   */
  stockBadge?: EnumValue;
  /**
   * Quantas unidades restam, somadas as variações — SÓ de 1 a 3, para a tag dizer
   * "Apenas 3 disponíveis". Ausente acima disso e no produto sem estoque.
   */
  availableQuantity?: number | null;
  /**
   * Promoção vigente do grupo. Ausente quando não há — e também quando o grupo
   * está **sem saldo**: anunciar preço de quem não tem o que vender é mandar o
   * cliente à loja para ouvir "acabou". Compare com `== null`.
   */
  promotion?: StorefrontPromotionDto | null;
  /**
   * O combo vigente do grupo. Ausente sem combo, com o grupo sem saldo e com uma
   * relâmpago no ar (ela vence o combo). Ausente também numa API anterior a
   * 05/10/2026.
   */
  combo?: StorefrontComboDto | null;
}

/** Variação ativa exibida no detalhe ("Caneca 300ml — R$ 25,00"). */
export interface StorefrontVariationDto {
  name: string;
  /** Preço de TABELA da variação. */
  price: number;
  /**
   * O que o cliente paga nesta variação enquanto a promoção durar. Ausente sem
   * promoção vigente — compare com `== null`.
   *
   * A lista "Escolha uma opção" fica logo abaixo do preço promocional do grupo:
   * sem este campo, quem escolhesse a variação leria o preço de tabela ao lado
   * do "a partir de" promocional.
   */
  promotionalPrice?: number | null;
  /** Esta opção acabou: continua na lista, mas não pode ser escolhida. Ausente em API antiga. */
  outOfStock?: boolean;
}

/**
 * Detalhe de um grupo exibível: galeria completa, etiquetas e variações.
 *
 * Só ele carrega os ids da taxonomia — o card não. Quem precisa deles é a trilha
 * "Departamento > Categoria > Produto", que só existe nesta tela; repetir três
 * campos em 24 cards por página engordaria o payload público à toa.
 */
export interface StorefrontProductDetailDto {
  productGroupId: number;
  name: string;
  description?: string | null;
  price: number;
  priceMax?: number | null;
  hasVariations: boolean;
  /** Primeiro nível da trilha; vira link para a vitrine filtrada. */
  departmentId: number;
  departmentName: string;
  /** Segundo nível da trilha. */
  categoryId: number;
  categoryName: string;
  images: StorefrontImageDto[];
  tags: StorefrontTagDto[];
  /** Vazia quando o grupo não tem variações. */
  variations: StorefrontVariationDto[];
  /** A mesma tag do card — o detalhe não pode discordar da vitrine. */
  stockBadge?: EnumValue;
  /** A mesma quantidade do card: só de 1 a 3, ausente fora disso. */
  availableQuantity?: number | null;
  /** A mesma promoção do card, pela mesma razão. */
  promotion?: StorefrontPromotionDto | null;
  /** O mesmo combo do card. */
  combo?: StorefrontComboDto | null;
}

/** Categoria na lista de filtros da vitrine. */
export interface StorefrontCategoryDto {
  id: number;
  name: string;
  /** Produtos visíveis nesta categoria, já considerando a busca ativa. */
  productCount: number;
}

/**
 * Departamento na lista de filtros, com as categorias que têm produto visível.
 *
 * Departamento sem vitrine não vem, e a contagem obedece à mesma busca da
 * listagem: faceta que promete número que a grade não entrega é pior que faceta
 * sem número.
 */
export interface StorefrontDepartmentDto {
  id: number;
  name: string;
  /** Soma das categorias — o grupo pertence a uma só, então não conta duas vezes. */
  productCount: number;
  categories: StorefrontCategoryDto[];
}

/**
 * Identidade da loja para rodapé/contato do site. Campos vazios significam
 * "não configurado" — o site cai no fallback hardcoded dele.
 */
export interface StorefrontCompanyDto {
  storeName: string;
  addressLine: string;
  cityState: string;
  phone: string;
  document: string;
  /**
   * Quantos produtos a seção "Novidades" da home mostra. Vem aqui, e não num
   * endpoint próprio, porque o rodapé já pede a identidade em toda página.
   * Opcional por segurança de versão; ausente vale o padrão do site (20).
   */
  newProductsCount?: number;
}

// ---------------------------------------------------------------- Promoções

/**
 * A espécie da promoção.
 *
 * As duas respondem perguntas diferentes: a Relâmpago é um evento com hora
 * marcada, a Dia a Dia é um patamar de preço. Só a primeira tem teto de 24h,
 * banner no site e nota de desempenho.
 *
 * **Vigendo as duas no mesmo produto, aplica-se a Relâmpago** — é a única
 * precedência do domínio, e existe para o produto com preço de patamar entrar na
 * relâmpago de sábado sem ninguém encerrar e recriar nada toda semana.
 */
export const PROMOTION_TYPE = {
  None: 0,
  /** Preço de patamar, sem hora marcada. Aceita desconto ZERO (a isca da porta). */
  Everyday: 1,
  /** Evento de preço num dia só, no máximo 24 horas. Exige desconto maior que zero. */
  Flash: 2,
  /**
   * Preço por QUANTIDADE, somando unidades de vários grupos ("3 esmaltes Risqué ou
   * Impala por R$ 20"). A relâmpago vence o combo; combo e Dia a Dia não convivem
   * no mesmo grupo (o servidor recusa).
   */
  Combo: 3,
} as const;

export type PromotionTypeCode = (typeof PROMOTION_TYPE)[keyof typeof PROMOTION_TYPE];

/** Rótulos das espécies, para tabela, select e cartaz. */
export const PROMOTION_TYPE_LABEL: Record<number, string> = {
  [PROMOTION_TYPE.Everyday]: "Dia a Dia",
  [PROMOTION_TYPE.Flash]: "Relâmpago",
  [PROMOTION_TYPE.Combo]: "Combo",
};

/** Espécies que o administrador pode escolher. `None` existe só para o zero do banco. */
export const SELECTABLE_PROMOTION_TYPES = [
  PROMOTION_TYPE.Everyday,
  PROMOTION_TYPE.Flash,
  PROMOTION_TYPE.Combo,
] as const;

/**
 * Como a promoção derruba o preço de cada variação do grupo.
 *
 * O preço promocional NUNCA é gravado no produto: é derivado deste tipo mais o
 * valor, a cada leitura. É o que mantém o "de/por" honesto e dispensa restaurar
 * preço quando a promoção acaba.
 */
export const PROMOTION_DISCOUNT_TYPE = {
  None: 0,
  /** Percentual sobre o preço de cada variação — respeita preços diferentes no grupo. */
  Percentage: 1,
  /** Preço final em reais, o MESMO para todas as variações. É o formato do cartaz. */
  FinalPrice: 2,
  /**
   * Preço de um KIT de `comboQuantity` unidades ("3 por R$ 20"). Só no Combo, e é o
   * que faz ele valer "a cada N itens". Com percentual ou preço final, o combo vale
   * "a partir de N itens".
   */
  KitPrice: 3,
} as const;

export type PromotionDiscountTypeCode =
  (typeof PROMOTION_DISCOUNT_TYPE)[keyof typeof PROMOTION_DISCOUNT_TYPE];

export const PROMOTION_DISCOUNT_TYPE_LABEL: Record<number, string> = {
  [PROMOTION_DISCOUNT_TYPE.Percentage]: "Percentual",
  [PROMOTION_DISCOUNT_TYPE.FinalPrice]: "Preço final",
  [PROMOTION_DISCOUNT_TYPE.KitPrice]: "Preço do kit",
};

/**
 * Os tipos de desconto POR UNIDADE — os do Dia a Dia, da Relâmpago e do combo "a
 * partir de N". O preço do kit fica fora: ele só existe no combo "a cada N", que o
 * formulário oferece como modo, não como tipo de desconto.
 */
export const SELECTABLE_PROMOTION_DISCOUNT_TYPES = [
  PROMOTION_DISCOUNT_TYPE.Percentage,
  PROMOTION_DISCOUNT_TYPE.FinalPrice,
] as const;

/**
 * Promoção como a retaguarda a exibe.
 *
 * Os preços viajam RESOLVIDOS, em faixa mín–máx: a listagem precisa deles em toda
 * linha, e mandar as variações de cada grupo para desenhar três colunas é o peso
 * de payload que a listagem de produtos já pagou uma vez.
 *
 * **Não há campo de situação** ("No ar", "Programada", "Encerrada", "Inativa"):
 * ela é derivada de `validFrom`, `validUntil` e `isActive` na tela, como a
 * listagem de campanhas faz.
 */
export interface PromotionDto {
  id: number;
  createdAt: string;
  updatedAt?: string | null;
  productGroupId: number;
  /** Nome do grupo promovido, já resolvido para a linha da tabela. No combo, todos, com " + ". */
  productGroupName: string;
  /** Capa do grupo. Ausente quando o produto não tem foto. */
  productGroupImageUrl?: string | null;
  /** Unidades que formam o combo (o "3" de "3 por R$ 20"). Ausente fora do combo. */
  comboQuantity?: number | null;
  /**
   * Os grupos do combo, com o da capa primeiro. Vazia nas outras espécies, cujo
   * grupo é `productGroupId`.
   */
  comboGroups?: PromotionComboGroupDto[];
  /** Enum PromotionType — pode vir como número ou nome; use `enumCode`. */
  type: EnumValue;
  /** Enum PromotionDiscountType — idem. */
  discountType: EnumValue;
  /** Percentual (0 a 90) ou preço final em reais, conforme `discountType`. */
  discountValue: number;
  /** Início da vigência, inclusivo. Instante local, sem `Z`. */
  validFrom: string;
  /** Fim da vigência, inclusivo. Ausente = sem prazo (só em Dia a Dia). */
  validUntil?: string | null;
  /** Teto de unidades do grupo por VENDA. Ausente = sem limite. Compare com `== null`. */
  maxQuantityPerSale?: number | null;
  /** Meta de unidades escrita pelo dono. Ausente = a nota usa a meta calculada. */
  targetQuantity?: number | null;
  isActive: boolean;
  /** Exibe no BANNER da vitrine. Só em Relâmpago. */
  showOnSite: boolean;
  /** Arte 4:5 (feed e WhatsApp). Ausente quando não há arte. Compare com `== null`. */
  feedImageId?: number | null;
  /**
   * URL GRAVADA da arte 4:5 — a mesma coluna que a capa do grupo usa, então passe
   * por `buildPublicImageUrl` antes de exibir.
   *
   * Pode vir ausente **com** `feedImageId` presente: a associação sobrevive à
   * remoção do arquivo do catálogo, e o slot aparece vazio em vez de quebrado.
   */
  feedImageUrl?: string | null;
  /** Arte 9:16 (Stories). */
  storyImageId?: number | null;
  /** URL gravada da arte 9:16. */
  storyImageUrl?: string | null;
  /** Menor preço de TABELA entre as variações ativas — o "de". */
  referencePriceMin: number;
  referencePriceMax: number;
  /** Menor preço promocional resultante — o "por". */
  promotionalPriceMin: number;
  promotionalPriceMax: number;
  /**
   * Menor margem sobre o preço promocional. **Ausente = desconhecida**, nunca
   * zero: grupo sem variação ativa não tem margem 0%, tem margem que a tela não
   * conseguiu medir. Compare com `== null`.
   */
  marginPercentMin?: number | null;
  marginPercentMax?: number | null;
  /**
   * Quanto a promoção custaria de faturamento vendendo a meta, pelo desconto
   * médio das variações. **Ausente sem meta** — o investimento REAL vem das
   * vendas atribuídas, e um projetado sem meta declarada seria confundido com ele.
   */
  projectedInvestment?: number | null;
  /**
   * O que a promoção JÁ custou de faturamento, sobre as vendas atribuídas a ela.
   *
   * Zero na que ainda não vendeu e na de destaque sem corte de preço — a tela
   * distingue as duas pela vigência. **Não é a nota**: a nota mede movimento
   * ("funcionou?") e mora na aba Performance; este número mede preço.
   */
  investment: number;
}

/** Um grupo que soma unidades num combo. */
export interface PromotionComboGroupDto {
  productGroupId: number;
  name: string;
}

/** Uma variação do grupo com a conta do preço promocional feita. */
export interface PromotionVariationDto {
  productId: number;
  /** Nome exibido, já com os valores de grade entre colchetes. */
  name: string;
  price: number;
  /** Custo da variação. Zero em produto que nunca teve entrada de estoque. */
  costPrice: number;
  /**
   * Preço de uma unidade na promoção. No combo "a cada N", é o kit dividido pela
   * quantidade — referência: no caixa o kit fecha no centavo (R$ 6,67, R$ 6,67 e
   * R$ 6,66 num "3 por R$ 20").
   */
  promotionalPrice: number;
  /** Ausente = desconhecida. Negativa quando a promoção vende abaixo do custo. */
  marginPercent?: number | null;
  stock: number;
}

/** Detalhe de uma promoção: tudo da listagem mais a tabela por variação. */
export interface PromotionDetailsDto extends PromotionDto {
  variations: PromotionVariationDto[];
}

/** Faixa da nota de uma promoção relâmpago. */
export const PROMOTION_PERFORMANCE_CLASS = {
  None: 0,
  Standout: 1,
  Steady: 2,
  Weak: 3,
  /** Nenhuma venda atribuída. Não é nota zero: é ausência de medida. */
  NoSales: 4,
} as const;

export type PromotionPerformanceClassCode =
  (typeof PROMOTION_PERFORMANCE_CLASS)[keyof typeof PROMOTION_PERFORMANCE_CLASS];

export const PROMOTION_PERFORMANCE_CLASS_LABEL: Record<number, string> = {
  [PROMOTION_PERFORMANCE_CLASS.Standout]: "Destaque",
  [PROMOTION_PERFORMANCE_CLASS.Steady]: "Regular",
  [PROMOTION_PERFORMANCE_CLASS.Weak]: "Fraco",
  [PROMOTION_PERFORMANCE_CLASS.NoSales]: "Sem venda",
};

/**
 * Um componente da nota, aberto: quanto valeu, contra qual régua, com o número
 * medido ao lado.
 *
 * Sem isso não há como recalibrar peso nenhum depois, e a nota vira um número
 * que se aceita ou se ignora — o oposto do que ela existe para fazer.
 */
export interface PromotionScoreComponentDto {
  /** Chave estável: `volume`, `dayShare`, `ticket` ou `basket`. */
  key: string;
  /** Peso na nota final, de 0 a 1. */
  weight: number;
  /** Pontos de 0 a 100 deste componente. */
  score: number;
  /** O que a promoção mediu — unidades, percentual, reais ou unidades por venda. */
  measured: number;
  /** A régua: o valor que vale nota cheia. */
  target: number;
  /** De onde a régua saiu, em uma frase curta. */
  targetSource: string;
  /** Saiu da conta por falta de vendas. Continua na lista, para a tela dizer o motivo. */
  excluded: boolean;
}

/** A nota da relâmpago, com os quatro componentes abertos. */
export interface PromotionScoreDto {
  /** Nota final de 0 a 100, inteira. */
  score: number;
  /**
   * Faixa da nota. **Chega pelo NOME** (`"Standout"`), como todo enum desta API:
   * o `JsonStringEnumConverter` está registrado globalmente. Leia com
   * `enumCode(x, PROMOTION_PERFORMANCE_CLASS)` — comparar direto com o código
   * numérico dá sempre falso, e o rótulo sai vazio.
   */
  class: EnumValue;
  components: PromotionScoreComponentDto[];
  /** Quantas ocorrências do mesmo dia da semana sustentaram a régua. */
  rulerOccurrences: number;
  /** A régua caiu para todos os dias por falta de ocorrências daquele dia. */
  rulerFellBackToAllDays: boolean;
  /** Nome do dia da semana da promoção, para a tela escrever "sábados". */
  weekdayName: string;
  /** Ticket e arraste saíram da conta e os dois que sobraram foram renormalizados. */
  renormalizedWithoutTicketAndBasket: boolean;
  /**
   * POR QUE os dois saíram, em meia frase. Ausente quando eles entraram.
   *
   * São **dois** motivos — poucas vendas no dia, e poucas vendas do produto na
   * régua —, e a tela que conhecia só o primeiro escrevia "com menos de três
   * vendas" ao lado de "Vendas: 30". Compare com `== null`.
   */
  ticketAndBasketExclusionReason?: string | null;
  /** Quantas vezes a promoção multiplicou o ritmo normal. Ausente sem régua. */
  impulseMultiplier?: number | null;
  /** Vendas em que a quantidade promocional passou do limite. */
  salesOverLimit: number;
  /**
   * Hora da última venda. Ao lado do fim da janela e do saldo, é a assinatura do
   * estoque que acabou — e é **inferência**, que a tela precisa declarar.
   */
  lastSaleAt?: string | null;
  /** Saldo atual do grupo. */
  groupStock: number;
}

/**
 * A escada de reais: o que a promoção custou e o que veio junto.
 *
 * **O investimento NÃO se subtrai do lucro.** O `profit` do item já está líquido
 * do desconto; fazer "retorno − investimento" conta o mesmo dinheiro duas vezes.
 */
export interface PromotionInvestmentDto {
  /** `Σ (promotion_discount × quantidade)`. Exato. */
  amount: number;
  /** Investimento por dia de vigência — é o que torna a Dia a Dia longa legível. */
  perDay: number;
  /** Lucro das linhas promocionais. Negativo quando o preço ficou abaixo do custo. */
  itemProfit: number;
  /** Lucro das outras linhas das vendas que levaram o produto. */
  dragProfit: number;
  /** `arraste ÷ investimento`. Ausente quando não houve investimento. */
  returnPerInvestedReal?: number | null;
  /** O mesmo num período equivalente sem promoção. **Estimativa.** */
  baselineProfit: number;
  /** `(lucro do item + arraste) − linha de base`. **Estimativa.** */
  balance: number;
  /** Não houve desconto: promoção de destaque. */
  isShowcaseOnly: boolean;
}

/** Totalizadores do patamar de preço. O Dia a Dia não tem nota. */
export interface PromotionEverydayDto {
  days: number;
  unitsPerDay: number;
  unitsPerDayBefore: number;
  /** Ausente quando o produto não vendia antes — não houve impulso infinito. */
  impulsePercent?: number | null;
  marginPercent?: number | null;
  marginPercentBefore?: number | null;
  ticket: number;
  storeTicket: number;
}

/** Um produto que saiu junto, nas mesmas vendas. */
export interface PromotionCompanionDto {
  productId: number;
  productName: string;
  units: number;
  profit: number;
}

/** Uma promoção anterior do mesmo grupo, com a nota que ela tirou. */
export interface PromotionHistoryEntryDto {
  promotionId: number;
  type: EnumValue;
  validFrom: string;
  validUntil?: string | null;
  soldUnits: number;
  investment: number;
  /**
   * Ausente em Dia a Dia, na relâmpago que ainda corre e na encerrada **sem venda
   * atribuída** — ali não há nota, e sim ausência de medida. Compare com
   * `== null`: "nota 0" em negrito condenaria o produto por algo não medido.
   */
  score?: number | null;
}

/**
 * A aba Performance de uma promoção.
 *
 * `score` só vem em Relâmpago e `everyday` só em Dia a Dia: um evento de preço e
 * um patamar respondem a perguntas diferentes, mas dividem a escada de reais.
 */
export interface PromotionPerformanceDto {
  promotionId: number;
  type: EnumValue;
  validFrom: string;
  validUntil?: string | null;
  /** Ainda no ar: os números são parciais, e a tela avisa. */
  isRunning: boolean;
  soldUnits: number;
  salesCount: number;
  revenue: number;
  investment: PromotionInvestmentDto;
  score?: PromotionScoreDto | null;
  everyday?: PromotionEverydayDto | null;
  companions: PromotionCompanionDto[];
  groupHistory: PromotionHistoryEntryDto[];
}

/**
 * Prévia do que uma promoção faria, sem gravar nada.
 *
 * Existe para o formulário não recalcular preço e margem por conta própria: a
 * conta é a mesma que vai valer no carrinho e na vitrine, e duas implementações
 * dela é como o site anuncia um preço e o caixa cobra outro.
 */
export interface PromotionPreviewDto {
  productGroupId: number;
  productGroupName: string;
  /**
   * Capa do grupo, já na forma gravada (passe por `buildPublicImageUrl`).
   *
   * Vem na PRÉVIA, e não só no detalhe, porque a modal do prompt da arte abre no
   * cadastro novo — antes de existir promoção para consultar.
   */
  productGroupImageUrl?: string | null;
  /**
   * Descrição do grupo. Alimenta dois blocos do prompt da arte: o subtítulo do
   * produto e a MEDIDA, que o plano manda procurar "no nome ou na descrição".
   * Ausente quando o grupo não tem descrição — compare com `== null`.
   */
  productGroupDescription?: string | null;
  variations: PromotionVariationDto[];
  referencePriceMin: number;
  referencePriceMax: number;
  promotionalPriceMin: number;
  promotionalPriceMax: number;
  marginPercentMin?: number | null;
  marginPercentMax?: number | null;
  projectedInvestment?: number | null;
  /** Alguma variação ficaria abaixo do custo. **Aviso, não recusa.** */
  hasPriceBelowCost: boolean;
  /** Alguma variação ficaria com margem abaixo de 30% (o corte apertado da loja). */
  hasTightMargin: boolean;
  /** O grupo tem variações com preços de tabela diferentes — importa com preço final. */
  hasMixedPrices: boolean;
  /** O grupo não tem nenhuma variação ativa: a promoção não apareceria em lugar nenhum. */
  hasNoActiveVariations: boolean;
}

/** Criação e edição de promoção. */
export interface SavePromotionPayload {
  /** O grupo promovido. No combo o servidor usa o primeiro de `productGroupIds`. */
  productGroupId: number;
  /** Os grupos do combo, na ordem escolhida. Vazio fora do combo. */
  productGroupIds?: number[];
  /** Unidades que formam o combo, de 2 a 99. Null fora do combo — o servidor recusa. */
  comboQuantity?: number | null;
  /** Nunca envie `None` (0): o backend recusa com 400. */
  type: PromotionTypeCode;
  /** Nunca envie `None` (0). */
  discountType: PromotionDiscountTypeCode;
  /** 0 a 90 no percentual; preço final em reais no outro. Zero só vale em Dia a Dia. */
  discountValue: number;
  /** Instante "yyyy-MM-ddTHH:mm:ss", sem `Z`. Obrigatório. */
  validFrom: string;
  /** Instante ou null. **Obrigatório em Relâmpago**, no mesmo dia e com no máximo 24h. */
  validUntil?: string | null;
  /** Teto de unidades por venda. Zero, negativo ou null significam SEM limite. */
  maxQuantityPerSale?: number | null;
  /** Meta de unidades. Zero, negativo ou null deixam a nota usar a meta calculada. */
  targetQuantity?: number | null;
  isActive: boolean;
  /** Só aceito em Relâmpago; o backend recusa com 400 em Dia a Dia. */
  showOnSite: boolean;
  /**
   * Arte 4:5, pelo ID de uma imagem **já enviada** por `POST /Images`.
   *
   * Null, zero ou ausente removem a arte: o formulário não tem "manter", e o
   * backend recusa com 400 um id que não existe mais no catálogo.
   */
  feedImageId?: number | null;
  /** Arte 9:16, mesma regra. */
  storyImageId?: number | null;
}

// ---------------------------------------------------------------------------
// Tarefas (TaskCards / TaskLabels) — lista de pendentes e finalizadas desde
// 23/10/2026; antes, um quadro de cinco colunas. As rotas guardam o nome "cards".
//
// Contrato do backend em Uaus.Backend.Api/Uaus.Application/DTOs/TaskCards/.
// ---------------------------------------------------------------------------

/**
 * A situação da tarefa (enum `TaskCardStatus` do backend): `Pending` ou `Done`.
 * Backlog, Fazendo e Testes eram colunas do quadro e só aparecem nas linhas antigas
 * do histórico ("moveu de Fazendo para Testes") — o servidor recusa gravá-las.
 */
export const TASK_CARD_STATUS = {
  None: 0,
  Backlog: 1,
  Pending: 2,
  Doing: 3,
  Testing: 4,
  Done: 5,
} as const;

/** Código da situação no que é ENVIADO ao servidor. Nas respostas o campo é `EnumValue`. */
export type TaskCardStatusCode = (typeof TASK_CARD_STATUS)[keyof typeof TASK_CARD_STATUS];

/**
 * Prioridade da TAREFA (enum `TaskCardPriority`), desde 23/10/2026. Os números são
 * os da prioridade de etiqueta, de onde as tarefas antigas a herdaram.
 */
export const TASK_CARD_PRIORITY = {
  None: 0,
  Low: 1,
  Normal: 2,
  High: 3,
  Urgent: 4,
} as const;

export type TaskCardPriorityCode = (typeof TASK_CARD_PRIORITY)[keyof typeof TASK_CARD_PRIORITY];

/**
 * Prioridade de uma etiqueta (enum `TaskLabelPriority`). Desde 23/10/2026 não
 * ordena nem pinta nada — a prioridade é da tarefa —, mas o servidor ainda a grava
 * e exige no cadastro da etiqueta.
 */
export const TASK_LABEL_PRIORITY = {
  None: 0,
  Low: 1,
  Normal: 2,
  High: 3,
  Urgent: 4,
} as const;

export type TaskLabelPriorityCode = (typeof TASK_LABEL_PRIORITY)[keyof typeof TASK_LABEL_PRIORITY];

/**
 * A paleta das etiquetas. O backend grava a CHAVE e recusa qualquer outra; quem
 * traduz para classes do tema é o admin.
 */
export const TASK_LABEL_COLORS = [
  "green",
  "yellow",
  "orange",
  "red",
  "purple",
  "blue",
  "sky",
  "lime",
  "pink",
  "gray",
] as const;

export type TaskLabelColor = (typeof TASK_LABEL_COLORS)[number];

export interface TaskLabelDto {
  id: number;
  name: string;
  /** Chave da paleta (`TASK_LABEL_COLORS`). */
  color: string;
  /** Enum TaskLabelPriority — chega como NOME. Só para o cadastro devolver o que recebeu. */
  priority: EnumValue;
  createdAt: string;
  updatedAt?: string | null;
}

/** Usuário que pode ser (ou é) responsável por uma tarefa. A lista mostra só o primeiro nome. */
export interface TaskCardMemberDto {
  userId: number;
  firstName: string;
  fullName: string;
}

export interface TaskCardAttachmentDto {
  id: number;
  fileName: string;
  contentType: string;
  /** Bytes. */
  size: number;
  url: string;
  createdAt: string;
  createdBy?: string | null;
}

/**
 * A tarefa como a LISTA a desenha: em vez da descrição e da solução inteiras, o
 * começo de cada uma em texto puro. O completo é o `TaskCardDto`, buscado ao abrir.
 */
export interface TaskCardSummaryDto {
  id: number;
  /** Sequencial legível ("#37"), nunca reaproveitado. */
  number: number;
  title: string;
  /** Enum TaskCardStatus — chega como NOME; leia com `enumCode` e `TASK_CARD_STATUS`. */
  status: EnumValue;
  /** Enum TaskCardPriority — chega como NOME; leia com `enumCode` e `TASK_CARD_PRIORITY`. */
  priority: EnumValue;
  /** Quando foi concluída. Omitido enquanto pendente. */
  finishedAt?: string | null;
  /** Nome de quem concluiu. Omitido sem a linha "finalizou" no histórico. */
  finishedBy?: string | null;
  hasDescription: boolean;
  /** O começo da descrição em texto puro. Omitido sem descrição. */
  descriptionPreview?: string | null;
  /** O começo da solução em texto puro. Omitido sem solução. */
  solutionPreview?: string | null;
  attachmentsCount: number;
  /** Por nome. */
  labels: TaskLabelDto[];
  /** Omitido em tarefa migrada sem ninguém, ou com o responsável excluído. */
  assignee?: TaskCardMemberDto | null;
  createdAt: string;
  /** Nome completo de quem anotou. */
  createdBy?: string | null;
  updatedAt?: string | null;
}

export interface TaskCardDto {
  id: number;
  number: number;
  title: string;
  /** HTML do editor do admin. Tarefas anteriores a 05/10/2026 trazem texto puro. */
  description?: string | null;
  /** Como a demanda foi resolvida, no formato da descrição. Grava-se por `saveTaskCardSolution`. */
  solution?: string | null;
  /** Enum TaskCardStatus — chega como NOME; leia com `enumCode`. */
  status: EnumValue;
  /** Enum TaskCardPriority — chega como NOME; leia com `enumCode`. */
  priority: EnumValue;
  finishedAt?: string | null;
  labels: TaskLabelDto[];
  assignee?: TaskCardMemberDto | null;
  /** Do mais recente para o mais antigo. */
  attachments: TaskCardAttachmentDto[];
  createdAt: string;
  updatedAt?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
}

/** A lista inteira numa resposta, mais quantas finalizadas antigas ficaram de fora. */
export interface TaskBoardDto {
  items: TaskCardSummaryDto[];
  /** Zero quando o admin pediu todas (`allFinished`). */
  hiddenFinishedCount: number;
  /** A janela em dias que o servidor aplicou (30). */
  finishedWindowDays: number;
}

/**
 * Criação ou edição. O PUT manda a tarefa inteira; `priority` e `assigneeId` são
 * obrigatórios — o servidor recusa sem eles, em vez de gravar um padrão por cima.
 */
export interface SaveTaskCardPayload {
  title: string;
  description?: string | null;
  priority: TaskCardPriorityCode;
  assigneeId: number;
  labelIds: number[];
}

/** Concluir (`Done`) ou reabrir (`Pending`). */
export interface MoveTaskCardPayload {
  status: TaskCardStatusCode;
  /** ZERO: no fim da situação (o servidor calcula). Resto do arrasto do quadro. */
  position: number;
}

export interface SaveTaskLabelPayload {
  name: string;
  color: TaskLabelColor;
  priority: TaskLabelPriorityCode;
}

/**
 * O que aconteceu numa linha da atividade da tarefa (enum `TaskCardActivityKind`).
 * Só `Comment` é escrito por uma pessoa; o resto o servidor grava junto com a
 * ação. A frase ("passou a tarefa para Bruno Lima") é montada pela tela. Arquivar,
 * membros e checklist saíram em 23/10/2026 e só aparecem nas linhas antigas.
 */
export const TASK_CARD_ACTIVITY_KIND = {
  None: 0,
  Comment: 1,
  Created: 2,
  Moved: 3,
  Archived: 4,
  Unarchived: 5,
  TitleChanged: 6,
  DescriptionChanged: 7,
  SolutionAdded: 8,
  SolutionEdited: 9,
  SolutionRemoved: 10,
  LabelAdded: 11,
  LabelRemoved: 12,
  MemberAdded: 13,
  MemberRemoved: 14,
  AttachmentAdded: 15,
  AttachmentRemoved: 16,
  ChecklistItemAdded: 17,
  ChecklistItemChecked: 18,
  ChecklistItemUnchecked: 19,
  ChecklistItemRemoved: 20,
  PriorityChanged: 21,
  AssigneeChanged: 22,
} as const;

export type TaskCardActivityKindCode = (typeof TASK_CARD_ACTIVITY_KIND)[keyof typeof TASK_CARD_ACTIVITY_KIND];

/** Uma linha da linha do tempo do cartão: comentário ou fato do histórico, do mais antigo ao mais recente. */
export interface TaskCardActivityDto {
  id: number;
  /** Enum TaskCardActivityKind — chega como NOME; leia com `enumCode` e `TASK_CARD_ACTIVITY_KIND`. */
  kind: EnumValue;
  /**
   * O HTML do comentário, ou o complemento do fato: nome da etiqueta, do anexo,
   * do responsável, da prioridade, título novo (e, nas linhas antigas, membro e
   * item do checklist). Omitido quando não há.
   */
  text?: string | null;
  /** Situação de origem ao mover (enum TaskCardStatus, pelo nome). */
  fromStatus?: EnumValue;
  /** Situação de destino ao mover, ou a situação em que a tarefa nasceu. */
  toStatus?: EnumValue;
  /** Quem fez. Só o autor vê "Editar" e "Excluir" no comentário. */
  userId?: number | null;
  /** Nome de quem fez, como estava no dia. */
  author?: string | null;
  createdAt: string;
  /** Num comentário, a última edição. Omitido se nunca foi editado. */
  updatedAt?: string | null;
}

export interface SaveTaskCardSolutionPayload {
  /** HTML do editor; vazio apaga a solução. */
  solution: string | null;
  /** Também conclui a tarefa, na mesma gravação ("Salvar e concluir"). */
  finish: boolean;
}

export interface SaveTaskCardCommentPayload {
  /** HTML do editor. */
  text: string;
}

// ---------------------------------------------------------------------------
// Programa de fidelidade (01/10/2026)
//
// O cartão digital é a via oficial; o de papel é espelho, carimbado quando o
// PDV pede. Regra de fábrica: carimbo a partir de R$ 10 (antes do prêmio),
// R$ 5 no 5º e no 10º, cartão novo com 1 extra, 12 meses de validade e 30 dias
// de folga para trocar o prêmio. Os enums chegam pelo nome; leia com `enumCode`.
// ---------------------------------------------------------------------------

export const LOYALTY_REWARD_STAGE = { None: 0, Middle: 1, Final: 2 } as const;
export const LOYALTY_REWARD_STATUS = { None: 0, Available: 1, Redeemed: 2, Cancelled: 3 } as const;
export const LOYALTY_STAMP_KIND = { None: 0, Purchase: 1, Bonus: 2, Adjustment: 3 } as const;
export const LOYALTY_CARD_STATUS = { None: 0, Open: 1, Completed: 2, Expired: 3, Cancelled: 4 } as const;

/** Como o cupom chegou à venda: pelo código do panfleto ou como prêmio do cartão. */
export const COUPON_REDEMPTION_CHANNEL = { None: 0, Code: 1, Loyalty: 2 } as const;
export type CouponRedemptionChannelCode =
  (typeof COUPON_REDEMPTION_CHANNEL)[keyof typeof COUPON_REDEMPTION_CHANNEL];

/** A configuração do programa, com o que a tela precisa para os botões. */
export interface LoyaltySettingsDto {
  isActive: boolean;
  /** Início do período ligado em curso; ausente quando desligado. */
  activeSince?: string | null;
  stampsPerCard: number;
  /** O carimbo do prêmio do meio; ausente = cartão só com o prêmio final. */
  middleStamp?: number | null;
  middleDiscountType: EnumValue;
  middleDiscountValue: number;
  middleCouponId?: number | null;
  middleCouponCode?: string | null;
  finalDiscountType: EnumValue;
  finalDiscountValue: number;
  finalCouponId?: number | null;
  finalCouponCode?: string | null;
  minimumPurchaseForStamp: number;
  /** Compra mínima do prêmio; ausente = a mesma do carimbo. */
  rewardMinimumPurchase?: number | null;
  bonusStampsOnNewCard: number;
  cardValidityMonths: number;
  rewardGraceDays: number;
  /** O que impede ligar agora, uma frase por problema. Vazia: pode ligar. */
  turnOnBlockers: string[];
}

/** A configuração inteira, como o modal salva. Ligar e desligar são ações à parte. */
export interface UpdateLoyaltySettingsPayload {
  stampsPerCard: number;
  middleStamp: number | null;
  middleDiscountType: CouponDiscountTypeCode;
  middleDiscountValue: number;
  middleCouponId: number | null;
  finalDiscountType: CouponDiscountTypeCode;
  finalDiscountValue: number;
  finalCouponId: number | null;
  minimumPurchaseForStamp: number;
  rewardMinimumPurchase: number | null;
  bonusStampsOnNewCard: number;
  cardValidityMonths: number;
  rewardGraceDays: number;
}

/** Um cartão: quantos carimbos tem, quantos precisa e até quando vale. */
export interface LoyaltyCardDto {
  id: number;
  stamps: number;
  stampsRequired: number;
  middleStamp?: number | null;
  openedAt: string;
  expiresAt: string;
  status: EnumValue;
  /** Em que carimbo cai o próximo prêmio deste cartão, e quanto vale pela regra de agora. */
  nextRewardAt: number;
  nextRewardType: EnumValue;
  nextRewardValue: number;
}

/** Um prêmio liberado, com o que valia na liberação. */
export interface LoyaltyRewardDto {
  id: number;
  stage: EnumValue;
  couponId: number;
  couponCode: string;
  discountType: EnumValue;
  discountValue: number;
  minimumPurchase: number;
  unlockedAt: string;
  redeemUntil: string;
  status: EnumValue;
  redeemedAt?: string | null;
  /** Disponível com o prazo de troca já passado. */
  expired: boolean;
}

/** O cartão do cliente como o caixa precisa dele ao identificá-lo. */
export interface CustomerLoyaltyDto {
  customerId: number;
  programActive: boolean;
  minimumPurchaseForStamp: number;
  /** O cartão aberto e dentro da validade; ausente quando ainda não tem (ou venceu). */
  card?: LoyaltyCardDto | null;
  /** Prêmios trocáveis agora, o que vence antes primeiro. */
  availableRewards: LoyaltyRewardDto[];
}

/** Um carimbo do extrato. `position` é até que carimbo do cartão a linha chega. */
export interface LoyaltyStatementStampDto {
  position: number;
  points: number;
  occurredAt: string;
  kind: EnumValue;
  saleId?: number | null;
  /** Motivo do ajuste manual. */
  reason?: string | null;
  /** Quem fez o ajuste manual (a auditoria do extrato, 06/12/2026); ausente nos demais. */
  userName?: string | null;
}

/** A segunda via do cartão: cada carimbo com a data, e os prêmios. */
export interface LoyaltyStatementDto {
  customerId: number;
  customerName: string;
  programActive: boolean;
  card?: LoyaltyCardDto | null;
  stamps: LoyaltyStatementStampDto[];
  rewards: LoyaltyRewardDto[];
  /**
   * Carimbos do cartão aberto que já viraram prêmio trocado: o ajuste não os
   * tira (06/12/2026). A API anterior a essa data não manda — quem lê trata
   * a ausência como "sem trava conhecida" e deixa o servidor decidir.
   */
  lockedStamps: number;
  /** Quantos carimbos o ajuste ainda pode tirar do cartão aberto. */
  removableStamps: number;
}

/** O que a venda fez no cartão, para o caixa mostrar o cartão e pedir o carimbo no papel. */
export interface LoyaltySaleOutcomeDto {
  stamped: boolean;
  /** Por que não carimbou ("abaixo do mínimo de R$ 10,00", "programa desligado"). */
  reason?: string | null;
  minimumPurchaseForStamp: number;
  /** Qual carimbo foi este no cartão que o recebeu: o número que vai no papel. */
  stampNumber?: number | null;
  /** Completou o cartão: recolher o papel e entregar um novo com `card.stamps` carimbos. */
  cardCompleted: boolean;
  card?: LoyaltyCardDto | null;
  /** Liberados por esta venda; valem a partir da próxima compra. */
  unlockedRewards: LoyaltyRewardDto[];
}

/** Os cards do painel no período. */
export interface LoyaltySummaryDto {
  from?: string | null;
  to?: string | null;
  participants: number;
  newParticipants: number;
  customersRegistered: number;
  customersRegisteredAtPdv: number;
  sales: number;
  salesWithCustomer: number;
  /** De 0 a 1. */
  identifiedShare: number;
  stampsGiven: number;
  rewardsUnlocked: number;
  rewardsRedeemed: number;
  rewardsDiscount: number;
  averageTicket: number;
  baselineAverageTicket: number;
  visitsPerCustomerPerMonth: number;
}

/** Ajuste manual de carimbos no admin, sempre com motivo (aparece no extrato). */
export interface AdjustLoyaltyStampsPayload {
  /** Carimbos a dar (positivo) ou tirar (negativo), de 1 a 10. */
  points: number;
  reason: string;
}

/** Os gráficos do painel (entrega 5). Os códigos são os dos enums de cliente. */
export interface LoyaltyChartsDto {
  stampsByWeek: { weekStart: string; stamps: number }[];
  funnel: { registered: number; stamped: number; reachedMiddle: number; completedCard: number };
  /** Retrato de hoje: cartões abertos por número de carimbos. */
  openCards: { stamps: number; cards: number; oneAway: boolean }[];
  acquisitionChannels: { code: number; count: number }[];
  genders: { code: number; count: number }[];
  ageRanges: { code: number; count: number }[];
  operators: { name: string; sales: number; salesWithCustomer: number; customersRegistered: number }[];
}

/** O filtro da lista de prêmios esperando troca; sem ele, os disponíveis. */
export type LoyaltyRewardStatusFilter = "available" | "redeemed" | "expired" | "cancelled" | "all";

/** As listas do "Para agir", pelo nome que vai na URL. */
export type LoyaltyActionList =
  "rewards-waiting" | "one-away" | "expiring" | "grace" | "inactive" | "birthdays";

/** O "Para agir" de hoje: quantos clientes em cada lista. */
export interface LoyaltyActionCountsDto {
  rewardsWaiting: number;
  oneStampAway: number;
  expiringSoon: number;
  inGrace: number;
  inactive: number;
  birthdays: number;
}

/** Uma linha de lista do "Para agir". */
export interface LoyaltyActionRowDto {
  customerId: number;
  name: string;
  phone?: string | null;
  stamps?: number | null;
  stampsRequired?: number | null;
  /** A data que importa na lista (vence em, última compra, aniversário). */
  date?: string | null;
  prize?: string | null;
  /** Nas listas de prêmio: quando foi liberado (a lista vem do mais novo). */
  unlockedAt?: string | null;
  /** Nas listas de prêmio: quando foi trocado. */
  redeemedAt?: string | null;
  /** Nas listas de prêmio: a situação gravada; o vencido vem em `expired`. */
  rewardStatus?: EnumValue | null;
  /** Nas listas de prêmio: disponível, mas passou do prazo de troca. */
  expired?: boolean | null;
}

// ------------------------------------------------- Catálogo de divulgação

/**
 * O tema de uma peça do catálogo de divulgação: de onde os produtos são
 * sorteados. Chega como NOME do enum; leia com `enumCode(valor, CATALOG_THEME)`.
 */
export const CATALOG_THEME = {
  None: 0,
  /** A mistura "inteligente": âncoras, novidades e descobertas, um terço cada. */
  General: 1,
  NewsAndOffers: 2,
  BestSellers: 3,
  /** "Achados": o que tem saldo e não vendeu em 90 dias. O nome é do dono. */
  Finds: 4,
  /** A mistura geral, restrita a um departamento. */
  Department: 5,
  /**
   * Peça personalizada (15/10/2026): os produtos escolhidos um a um. Só existe
   * no registro da peça — o sorteio recusa — e não entra no descanso do sorteio.
   */
  Custom: 6,
  /**
   * Banner de destaque (04/11/2026): UM produto por imagem. Só existe no
   * registro da peça — o sorteio recusa — e não entra no descanso do sorteio.
   */
  Spotlight: 7,
  /** Natal (05/11/2026): só a categoria "Natal", na mistura geral, como o departamento. */
  Christmas: 8,
  /**
   * Reposição (05/11/2026): só quem recebeu compra nos últimos 7 dias e não é
   * novidade — a régua do banner de destaque.
   */
  Restock: 9,
  /** Novidades (05/11/2026): só o que está na loja há até 30 dias, mesmo em promoção. */
  NewArrivals: 10,
  /**
   * Uaus+ (09/12/2026): só os cadastros com a etiqueta "Uaus+", na mistura geral.
   * É o único tema em que eles saem: os outros sorteios os deixam de fora.
   */
  UausPlus: 11,
} as const;

/**
 * Por que um cadastro não pode entrar numa peça: o critério do sorteio, dito em
 * voz alta para a escolha à mão. Chega como NOME do enum.
 */
export const CATALOG_UNAVAILABLE_REASON = {
  None: 0,
  /** Sem "Exibir no site", sem produto ativo ou excluído. */
  NotOnSite: 1,
  /** Sem saldo num produto ativo. */
  OutOfStock: 2,
  NoPhoto: 3,
} as const;

/**
 * O papel que fez o produto sair no sorteio. Cada cadastro tem um só, pela
 * prioridade desta ordem. Chega como NOME do enum.
 */
export const CATALOG_ROLE = {
  None: 0,
  Offer: 1,
  /** Até 30 dias na loja. */
  New: 2,
  BestSeller: 3,
  /** Vendeu no período, fora do terço de cima. */
  Regular: 4,
  /** Tem saldo e não vendeu no período. */
  Slow: 5,
  /**
   * Reposição: compra nos últimos 7 dias num produto que não é novidade. Só no
   * banner de destaque — o sorteio não classifica ninguém assim.
   */
  Restock: 6,
} as const;

/** Um tema disponível, com quantos cadastros ele tem para sortear. */
export interface CatalogThemeDto {
  theme: EnumValue;
  /** Só no tema `Department`. */
  departmentId?: number | null;
  /** Só no tema `Department`. */
  departmentName?: string | null;
  products: number;
  /**
   * Desses, quantos têm a capa com o menor lado de ao menos 300 px — os que o
   * catálogo em PDF aceita. Capa ainda não medida conta como grande.
   */
  productsWithLargePhoto: number;
}

/**
 * Um produto sorteado: o papel e o card.
 *
 * O card é o MESMO da vitrine pública, montado pelo mesmo serviço — o preço, o
 * "de/por" e a tag de escassez da peça não têm como divergir do site. E, por
 * ser ele, não carrega custo nem saldo.
 */
export interface CatalogItemDto {
  role: EnumValue;
  /**
   * O cadastro é da Uaus+: basta uma variação com a etiqueta. As `tags` do card não
   * servem para isso, porque trazem as de uma variação só. Ausente numa API anterior a
   * 25/12/2026.
   */
  isUausPlus?: boolean;
  product: StorefrontProductDto;
}

/** O resultado de um sorteio. */
export interface CatalogDrawDto {
  /** A semente usada: a enviada, ou a que o servidor escolheu. */
  seed: number;
  /** Os produtos da peça, na ordem em que devem ser desenhados. */
  items: CatalogItemDto[];
  /** Reservas para o produto cuja foto não carregar. Nunca ofertas. */
  reserves: CatalogItemDto[];
}

/**
 * Um resultado da busca da peça personalizada. Lista também quem NÃO pode
 * entrar, com o motivo (`CATALOG_UNAVAILABLE_REASON`).
 */
export interface CatalogSearchItemDto {
  productGroupId: number;
  /** O nome do cadastro, o mesmo do card. */
  name: string;
  /** A capa, para a miniatura. Ausente sem foto. */
  imageUrl?: string | null;
  unavailable: EnumValue;
  /**
   * O card do site, só para quem pode entrar. Serve à lista da tela: o preço
   * impresso é consultado de novo na hora de gerar.
   */
  card?: StorefrontProductDto | null;
}

/** Um cadastro escolhido que deixou de poder entrar, e por quê. */
export interface CatalogUnavailableDto {
  productGroupId: number;
  reason: EnumValue;
}

/** Os produtos da peça personalizada, prontos para o desenho. */
export interface CatalogSelectionDto {
  /** Card e papel de cada escolhido que pode entrar, NA ORDEM PEDIDA. */
  items: CatalogItemDto[];
  /** Quem foi escolhido e já não pode entrar (vendeu tudo, saiu do site). */
  unavailable: CatalogUnavailableDto[];
}

/**
 * Um produto para o banner de destaque (04/11/2026): o card de agora, se ele pode
 * entrar, e o que o servidor sabe para sugerir o tipo. A promoção é a do card
 * (`promotion` ou `combo`); a novidade e a reposição vêm prontas, pela régua do
 * catálogo.
 */
export interface CatalogSpotlightDto {
  productGroupId: number;
  /** O nome do cadastro, o mesmo do card. */
  name: string;
  /** A capa. Ausente sem foto. */
  imageUrl?: string | null;
  /** Por que não pode entrar (`CATALOG_UNAVAILABLE_REASON`); `None` quando pode. */
  unavailable: EnumValue;
  /** O card do site de AGORA. Ausente para quem não pode entrar. */
  card?: StorefrontProductDto | null;
  /** Há quantos dias está na loja, pela régua do sorteio. */
  daysInStore: number;
  /** Até 30 dias na loja. */
  isNew: boolean;
  /** O dia do lote de compra mais recente, sem fuso. Ausente sem compra registrada. */
  lastPurchaseEntryOn?: string | null;
  /** Compra nos últimos 7 dias, sem ser novidade. */
  isRestock: boolean;
}

/** O formato de uma peça. Vai ao servidor como código e volta como NOME. */
export const CATALOG_FORMAT = {
  None: 0,
  /** Banner 9:16. */
  Story: 1,
  /** Banner 4:5. */
  Feed: 2,
  /** Catálogo em PDF. */
  Pdf: 3,
} as const;

/** O resultado do registro de uma peça que saiu do admin. */
export interface CatalogPieceRegisteredDto {
  id: number;
  /** A peça já estava registrada com esta chave: nada foi gravado agora. */
  alreadyRegistered: boolean;
}

/** Um produto de uma peça registrada, com a venda antes e depois. */
export interface CatalogPieceItemDto {
  productGroupId: number;
  /** O nome ATUAL do cadastro. */
  name: string;
  role: EnumValue;
  /** O preço impresso na peça. */
  price: number;
  unitsBefore: number;
  unitsAfter: number;
}

/** Uma peça que saiu do admin (compartilhada ou baixada). */
export interface CatalogPieceDto {
  id: number;
  /** Quando a peça saiu, no horário da loja. */
  sharedAt: string;
  sharedBy?: string | null;
  theme: EnumValue;
  /** Só no tema `Department`. */
  departmentName?: string | null;
  format: EnumValue;
  title: string;
  /** Dias inteiros já medidos depois da peça, de 0 a `measureDays`. */
  measuredDays: number;
  /** A semana fechou: os números não mudam mais. */
  isComplete: boolean;
  /** Unidades vendidas dos produtos da peça no MESMO trecho da semana anterior. */
  unitsBefore: number;
  /** Unidades vendidas dos produtos da peça desde que ela saiu. */
  unitsAfter: number;
  /** Na ordem em que foram desenhados. */
  items: CatalogPieceItemDto[];
}

/** O histórico das peças, com as réguas que o servidor usou. Só Admin. */
export interface CatalogPieceHistoryDto {
  /** Quantos dias cada lado da comparação cobre quando ela se completa. */
  measureDays: number;
  /** Por quantos dias o sorteio evita repetir quem saiu numa peça. */
  cooldownDays: number;
  /** Da mais recente para a mais antiga. */
  pieces: CatalogPieceDto[];
}

/** A separação de um cadastro com venda que trocou de código (22/10/2026). */
export interface ProductBarcodeSplitDto {
  /** A variação nova, com o código novo e sem marca. */
  newProductId: number;
  newBarcode: string;
  /** O código que ficou no cadastro editado. */
  previousBarcode: string;
  /** A marca que o cadastro editado recebeu ("M1"). */
  previousBrand: string;
}

/**
 * Relatório "Perfil dos clientes" (06/12/2026). Tudo conta VENDAS, não pessoas:
 * a venda sem cliente não tem como ser deduplicada. Venda cancelada não entra.
 */
export interface CustomerProfileReportDto {
  /** Primeiro dia do período (yyyy-MM-dd, data da loja). */
  from: string;
  /** Último dia, inclusivo. */
  to: string;
  totals: CustomerProfileTotalsDto;
  /** Um ponto por dia, até o último dia ou hoje, o que vier antes. */
  days: CustomerProfileDayDto[];
  /** Por sexo (`CUSTOMER_GENDER`), todas as fatias, a de zero também. */
  genders: CustomerProfileSliceDto[];
  /** Pelas quatro faixas de olho (`OBSERVED_AGE_RANGE`); a do cadastro entra convertida. */
  ageRanges: CustomerProfileSliceDto[];
  operators: CustomerProfileOperatorDto[];
  vouchers: CustomerProfileVoucherDto[];
}

export interface CustomerProfileTotalsDto {
  sales: number;
  revenue: number;
  averageTicket: number;
  salesWithCustomer: number;
  salesWithoutCustomer: number;
  /** Vendas sem cliente com sexo ou idade anotados. */
  observedProfiles: number;
  /** Vendas marcadas como primeira compra na loja. */
  newCustomers: number;
  /** Vendas em que a pergunta da primeira compra foi respondida. */
  firstPurchaseAnswered: number;
  vouchersHandedOut: number;
}

export interface CustomerProfileDayDto {
  /** yyyy-MM-dd */
  date: string;
  sales: number;
  newCustomers: number;
  /** Das primeiras compras do dia, as que saíram com cliente cadastrado. */
  newCustomersIdentified: number;
}

/** Uma fatia do perfil: o anotado no caixa e o cadastrado lado a lado. */
export interface CustomerProfileSliceDto {
  /** Código do enum; zero é "não informado / não anotado". */
  code: number;
  observedSales: number;
  registeredSales: number;
  /** Faturamento das duas fontes. */
  revenue: number;
  /** Valor médio da compra nas duas fontes; zero sem venda. */
  averageTicket: number;
}

export interface CustomerProfileOperatorDto {
  name: string;
  sales: number;
  salesWithoutCustomer: number;
  /** Das vendas sem cliente, as que ganharam sexo ou idade anotados. */
  observedProfiles: number;
  newCustomers: number;
  vouchersHandedOut: number;
}

export interface CustomerProfileVoucherDto {
  campaignId: number;
  campaignName: string;
  /** Valor do vale configurado hoje; ausente se a campanha deixou de entregar vale. */
  voucherValue?: number | null;
  handedOut: number;
  /**
   * Todos os cupons da campanha usados no período: mistura o cupom de rua com o
   * do vale. Para a volta do cliente, leia `coupons`.
   */
  redeemed: number;
  redeemedDiscount: number;
  /** Os usos abertos por código de cupom, o mais usado primeiro. */
  coupons: CustomerProfileVoucherCouponDto[];
}

/** Os usos de um cupom da campanha no período (o código gravado no uso). */
export interface CustomerProfileVoucherCouponDto {
  code: string;
  redeemed: number;
  redeemedDiscount: number;
}

/*
 * Pesquisas pelo celular (10/12/2026). As perguntas de cada pesquisa moram no
 * catálogo da API (`SurveyCatalog`); o admin recebe a definição pronta em
 * `GET /Surveys/{key}` e só desenha.
 */

/** Como a pergunta é respondida (`SurveyQuestionType`; a API manda o nome). */
export const SURVEY_QUESTION_TYPE = { SingleChoice: 1, MultipleChoice: 2, Text: 3 } as const;
export type SurveyQuestionTypeCode = (typeof SURVEY_QUESTION_TYPE)[keyof typeof SURVEY_QUESTION_TYPE];

/** Uma alternativa de resposta. */
export interface SurveyOptionDto {
  key: string;
  label: string;
  /** Abre um campo de texto opcional para completar ("Outro: ..."). */
  allowsText: boolean;
  /** Recado ao entrevistador quando a opção é marcada (ex.: explicar onde a loja fica). */
  hint?: string | null;
}

/** A pergunta ANTERIOR e as opções dela que fazem a pergunta aparecer. */
export interface SurveyConditionDto {
  questionKey: string;
  optionKeys: string[];
}

export interface SurveyQuestionDto {
  key: string;
  /** O que o entrevistador lê em voz alta. */
  label: string;
  /** Dica para o entrevistador; não é lida para o entrevistado. */
  hint?: string | null;
  /** `SURVEY_QUESTION_TYPE`, lido com `enumCode`. */
  type: EnumValue;
  /** Visível e obrigatória barra o envio enquanto não respondida. */
  required: boolean;
  options: SurveyOptionDto[];
  /** Omitida = sempre visível. */
  showIf?: SurveyConditionDto | null;
  /** Recado que o site mostra, numa tela própria, logo depois da resposta. */
  notice?: string | null;
  /** O site aproveita a resposta dada em outra pesquisa e só pergunta a quem não a respondeu. */
  inherited: boolean;
}

/** A pesquisa como o formulário a desenha, com os contadores. */
export interface SurveyDto {
  key: string;
  title: string;
  description?: string | null;
  /** Encerrada, o formulário não grava. */
  isOpen: boolean;
  /** Respondida no site, pela própria pessoa, e não por um entrevistador. */
  isPublic: boolean;
  /** Pede gênero e faixa etária aparentes, obrigatórios, depois das perguntas. */
  collectsObservedProfile: boolean;
  totalResponses: number;
  /** Respostas de hoje, no horário da loja. */
  todayResponses: number;
  questions: SurveyQuestionDto[];
}

/** Uma pesquisa na lista, sem as perguntas. */
export interface SurveySummaryDto {
  key: string;
  title: string;
  description?: string | null;
  isOpen: boolean;
  /** Respondida no site, pela própria pessoa, e não por um entrevistador. */
  isPublic: boolean;
  totalResponses: number;
  todayResponses: number;
}

/** Uma linha de resposta gravada, com o texto que o entrevistador leu. */
export interface SurveyResponseAnswerDto {
  questionKey: string;
  /** Omitida na pergunta de texto livre. */
  optionKey?: string | null;
  textValue?: string | null;
  questionLabel: string;
  optionLabel?: string | null;
}

/** Uma entrevista gravada. */
export interface SurveyResponseDto {
  id: number;
  surveyKey: string;
  /** Posição entre as não excluídas, da primeira (1) à mais recente: o "nº 12" da tela. */
  number: number;
  /** Horário da loja, sem fuso (armadilha 8: exibir com `formatBrasiliaDateTime`). */
  answeredAt: string;
  createdBy?: string | null;
  /** `CUSTOMER_GENDER`, lido com `enumCode`. */
  observedGender: EnumValue;
  /** `OBSERVED_AGE_RANGE`, lido com `enumCode`. */
  observedAgeRange: EnumValue;
  notes?: string | null;
  /** Uma linha por opção marcada, na ordem das perguntas. */
  answers: SurveyResponseAnswerDto[];
}

/** A resposta a uma pergunta. Só as perguntas visíveis e respondidas vão. */
export interface SurveyAnswerPayload {
  questionKey: string;
  /** Uma na escolha única, uma ou mais na múltipla, nenhuma no texto livre. */
  optionKeys: string[];
  /** A pergunta aberta, ou o complemento da opção "Outro". */
  text?: string | null;
}

/** O conteúdo de uma entrevista: o mesmo na gravação e na correção. */
export interface SurveyResponseContentPayload {
  /** Zero quando a pesquisa não anota perfil. */
  observedGender: CustomerGenderCode;
  observedAgeRange: ObservedAgeRangeCode;
  notes?: string | null;
  answers: SurveyAnswerPayload[];
}

/** A correção de uma entrevista gravada: o conteúdo inteiro de novo, sem a chave do aparelho. */
export type UpdateSurveyResponsePayload = SurveyResponseContentPayload;

/** Uma opção nos resultados. */
export interface SurveyOptionResultDto {
  key: string;
  label: string;
  count: number;
}

/** Um texto digitado (a pergunta aberta, ou o "qual?" do "Outro"). */
export interface SurveyTextResultDto {
  responseId: number;
  /** A opção que abriu o texto ("Outro"); omitida na pergunta aberta. */
  optionLabel?: string | null;
  text: string;
  /** Horário da loja, sem fuso (armadilha 8). */
  answeredAt: string;
}

/** O resultado de uma pergunta. */
export interface SurveyQuestionResultDto {
  key: string;
  /** A redação ATUAL da pergunta; as contas agrupam pela chave. */
  label: string;
  /** `SURVEY_QUESTION_TYPE`, lido com `enumCode`. */
  type: EnumValue;
  /** Quantas entrevistas responderam: a base da porcentagem. Na múltipla, a soma das opções passa dela. */
  respondents: number;
  /** Na ordem da pesquisa; vazio no texto livre. */
  options: SurveyOptionResultDto[];
  /** Da entrevista mais recente para a mais antiga, no máximo 100. */
  texts: SurveyTextResultDto[];
}

export interface SurveyGenderCountDto {
  /** `CUSTOMER_GENDER`, lido com `enumCode`. */
  gender: EnumValue;
  count: number;
}

export interface SurveyAgeRangeCountDto {
  /** `OBSERVED_AGE_RANGE`, lido com `enumCode`. */
  ageRange: EnumValue;
  count: number;
}

export interface SurveyNoteDto {
  responseId: number;
  answeredAt: string;
  notes: string;
}

/** Os resultados de uma pesquisa (11/12/2026). Só entrevistas não excluídas. */
export interface SurveyResultsDto {
  surveyKey: string;
  title: string;
  /** Encerrada, a correção também não grava: a tela esconde o "Editar". */
  isOpen: boolean;
  /** Respondida no site, pela própria pessoa, e não por um entrevistador. */
  isPublic: boolean;
  /** O caminho da pesquisa no site (ex.: `/pesquisa`); omitido na da rua. */
  sitePath?: string | null;
  totalResponses: number;
  todayResponses: number;
  /** Omitida sem entrevista. */
  firstAnsweredAt?: string | null;
  /** Omitida sem entrevista. */
  lastAnsweredAt?: string | null;
  /** Na ordem da pesquisa. */
  questions: SurveyQuestionResultDto[];
  /** Feminino e masculino; vazio quando a pesquisa não anota perfil. */
  genders: SurveyGenderCountDto[];
  /** Da faixa mais nova à mais velha; vazio quando a pesquisa não anota perfil. */
  ageRanges: SurveyAgeRangeCountDto[];
  /** Da mais recente para a mais antiga, no máximo 100. */
  notes: SurveyNoteDto[];
}

/**
 * A pesquisa que o site mostra a quem não tem login (17/12/2026). Sem contador e
 * sem a descrição interna.
 */
export interface PublicSurveyDto {
  key: string;
  /** Encerrada, não aceita resposta nova nem mudança. */
  isOpen: boolean;
  /** O recado acima da primeira pergunta. */
  intro?: string | null;
  /** A pesquisa de onde o aparelho aproveita as respostas das perguntas `inherited`. */
  inheritsFrom?: string | null;
  /** O convite para outra pesquisa; omitido quando não há, ou ela encerrou. */
  followUp?: PublicSurveyFollowUpDto | null;
  questions: SurveyQuestionDto[];
}

/** O convite para outra pesquisa do site, na tela de agradecimento. */
export interface PublicSurveyFollowUpDto {
  surveyKey: string;
  invite: string;
  buttonLabel: string;
}

/** Uma linha do que este aparelho respondeu. */
export interface PublicSurveyAnswerDto {
  questionKey: string;
  optionKey?: string | null;
  textValue?: string | null;
}

/** O que este aparelho respondeu. */
export interface PublicSurveyResponseDto {
  answers: PublicSurveyAnswerDto[];
}

/** O envio do site. O mesmo código regrava a mesma resposta. */
export interface SavePublicSurveyResponsePayload {
  /** Código secreto do aparelho (UUID): é a única chave para reler e mudar a resposta. */
  responseToken: string;
  answers: SurveyAnswerPayload[];
}

export interface SaveSurveyResponsePayload extends SurveyResponseContentPayload {
  /**
   * Gerado a cada formulário novo e repetido no reenvio: se o 4G cair depois de
   * gravar, o servidor devolve a resposta já gravada em vez de duplicar.
   */
  clientRequestId: string;
}
