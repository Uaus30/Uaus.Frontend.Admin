import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  handleSubmit: vi.fn(),
  validateProductForm: vi.fn(),
  aboveCoreLineItems: vi.fn(),
  onRequestClose: vi.fn(),
  onDeleted: vi.fn(),
  navigate: vi.fn(),
  activePromotion: { current: null as null | { id: number; kind: string } },
}));

// A rota é o que o "Cadastrar/Editar promoção" do menu muda; o roteador em si não participa.
vi.mock("wouter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("wouter")>()),
  useLocation: () => ["/produtos/7/detalhes", mocks.navigate],
}));
// A promoção que vale agora (a resolução tem teste próprio): controlada por teste.
vi.mock("../../../hooks/useProductGroupPromotion", () => ({
  useProductGroupPromotion: () => mocks.activePromotion.current,
}));

// As abas e as modais não participam da decisão em teste — o que importa é o
// que o submit do formulário faz depois de gravar. Cada uma deixa só um campo:
// o do código de barras DENTRO do form, e o da modal de entrada, que é portal
// com `<form>` próprio — os dois lados do Enter do leitor.
vi.mock("../ProductGeneralTab", () => ({
  ProductGeneralTab: () => <input aria-label="Código de barras" />,
}));
vi.mock("../ProductStockTab", async () => {
  const { createPortal } = await import("react-dom");
  return {
    ProductStockTab: () =>
      createPortal(
        <form>
          <input aria-label="Quantidade da entrada" />
        </form>,
        document.body,
      ),
  };
});
// A aba Vendas consulta o servidor e só monta quando aberta; aqui não decide nada.
vi.mock("../ProductSalesTab", () => ({ ProductSalesTab: () => null }));
vi.mock("../ProductEditorDialogs", () => ({ ProductEditorDialogs: () => null }));
vi.mock("../VariationGradesModal", () => ({ VariationGradesModal: () => null }));
vi.mock("../ProductWebImageSearch", () => ({ ProductWebImageSearch: () => null }));
vi.mock("../../editor/ProductOptionalFields", () => ({ ProductOptionalFields: () => <div /> }));
// O histórico consulta o servidor; aqui importa só que a aba o monte.
vi.mock("../../ProductHistoryTimeline", () => ({
  ProductHistoryTimeline: ({ productGroupId }: { productGroupId: number }) => (
    <p>histórico do grupo {productGroupId}</p>
  ),
}));
// A tarja da conferência consulta o servidor; aqui ela não decide nada.
vi.mock("../ProductStockCountBanner", () => ({ ProductStockCountBanner: () => null }));

// A validação tem teste próprio; aqui ela só precisa deixar o salvar seguir —
// inclusive a pergunta da margem negativa (22/10/2026). A de preço acima de
// R$ 30 (29/11/2026) é controlada por teste.
vi.mock("../../../lib/validateProductForm", () => ({
  validateProductForm: mocks.validateProductForm,
  aboveCoreLineItems: mocks.aboveCoreLineItems,
  belowCostItems: () => [],
}));
// O "Último custo" do produto simples vem do servidor; aqui não há custo.
vi.mock("../../../hooks/useProductForEntry", () => ({
  useProductForEntry: () => ({ data: undefined }),
}));

const { ProductDetailScreen } = await import("../ProductDetailScreen");

/** O mínimo do `useProductEditor` que a tela lê. */
function fakeEditor(extras: Record<string, unknown> = {}) {
  return {
    isDirty: true,
    form: { productGroupName: "CANECA", hasVariations: false, images: [], notes: "" },
    productEditor: { id: 7, name: "CANECA", barcode: "7891234567890" },
    variationDrafts: [],
    editingGroupId: 7,
    setImages: vi.fn(),
    // A galeria alimenta a pergunta da primeira foto (`useFirstPhotoSitePrompt`).
    galleryImages: [],
    setForm: vi.fn(),
    saving: false,
    handleSubmit: mocks.handleSubmit,
    handleDeleteVariation: vi.fn(),
    selectedGrades: [],
    hasSavedVariations: false,
    applyGrades: vi.fn(),
    purchaseContext: null,
    completePurchaseReceipt: vi.fn(),
    ...extras,
  } as unknown as Parameters<typeof ProductDetailScreen>[0]["editor"];
}

function renderScreen(extras: Record<string, unknown> = {}) {
  return render(
    <ProductDetailScreen
      editor={fakeEditor(extras)}
      onRequestClose={mocks.onRequestClose}
      onDeleted={mocks.onDeleted}
    />,
  );
}

/** O cadastro NOVO que veio do "Lançar recebimento" de uma compra. */
const vindoDaCompra = {
  editingGroupId: null,
  purchaseContext: { purchaseId: 7, supplierId: 1, quantity: 20, unitCost: 4.5, productName: "SACOLA" },
};

describe("ProductDetailScreen — cadastro vindo da compra", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validateProductForm.mockReturnValue({ errors: {}, firstErrorElementId: null });
    mocks.aboveCoreLineItems.mockReturnValue({ itens: [], maiorPreco: null });
    mocks.handleSubmit.mockResolvedValue(true);
  });

  it("o cadastro da compra salva normalmente (não há mais congelamento, 10/12/2026)", async () => {
    renderScreen(vindoDaCompra);

    fireEvent.click(screen.getAllByRole("button", { name: /salvar/i })[0]);

    await waitFor(() => expect(mocks.handleSubmit).toHaveBeenCalled());
  });
});

describe("ProductDetailScreen — o que cada botão faz", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validateProductForm.mockReturnValue({ errors: {}, firstErrorElementId: null });
    mocks.aboveCoreLineItems.mockReturnValue({ itens: [], maiorPreco: null });
    mocks.handleSubmit.mockResolvedValue(true);
  });

  it("preço acima de R$ 30 pergunta se é Uaus+ e só grava com o sim (sem teto desde 29/11/2026)", async () => {
    mocks.aboveCoreLineItems.mockReturnValue({ itens: ["CANECA"], maiorPreco: 189.9 });
    renderScreen();

    fireEvent.click(screen.getAllByRole("button", { name: /salvar/i })[0]);

    expect(await screen.findByText("Preço acima de R$ 30")).toBeTruthy();
    expect(screen.getByText(/R\$\s*189,90 passa de R\$\s*30,00/)).toBeTruthy();
    expect(mocks.handleSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sim, é Uaus+" }));

    await waitFor(() => expect(mocks.handleSubmit).toHaveBeenCalledTimes(1));
  });

  it("acima de R$ 30, Revisar o preço não grava", async () => {
    mocks.aboveCoreLineItems.mockReturnValue({ itens: ["CANECA"], maiorPreco: 299 });
    renderScreen();

    fireEvent.click(screen.getAllByRole("button", { name: /salvar/i })[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Revisar o preço" }));

    await waitFor(() => expect(screen.queryByText("Preço acima de R$ 30")).toBeNull());
    expect(mocks.handleSubmit).not.toHaveBeenCalled();
  });

  it("Salvar grava e CONTINUA na tela (decisão do dono, 23/09/2026)", async () => {
    renderScreen();
    const salvar = screen.getAllByRole("button", { name: /salvar/i })[0];
    // A dica diz o que o botão faz: até 23/09/2026 ela prometia voltar para a listagem.
    expect(salvar.getAttribute("title")).toBe("Salvar e continuar neste cadastro");

    fireEvent.click(salvar);

    await waitFor(() => expect(mocks.handleSubmit).toHaveBeenCalled());
    // Voltar para a listagem é o botão de voltar, e só ele.
    expect(mocks.onRequestClose).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: /dados/i }).getAttribute("aria-selected")).toBe("true");
  });

  it("a aba Histórico mostra o histórico do grupo sem sair do cadastro", async () => {
    renderScreen();

    fireEvent.mouseDown(screen.getByRole("tab", { name: /histórico/i }));

    expect(await screen.findByText("histórico do grupo 7")).toBeTruthy();
  });

  it("não há mais a aba Opcionais: os campos moram na aba Dados (04/10/2026)", () => {
    renderScreen();

    expect(screen.queryByRole("tab", { name: "Opcionais" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Dados" })).toBeTruthy();
  });

  it("cadastro novo não tem histórico ainda: a aba fica travada", () => {
    renderScreen({ editingGroupId: null });

    expect(screen.getByRole("tab", { name: /histórico/i }).hasAttribute("disabled")).toBe(true);
  });

  it("Salvar que o servidor recusou mantém a pessoa na tela", async () => {
    mocks.handleSubmit.mockResolvedValue(false);
    renderScreen();

    fireEvent.click(screen.getAllByRole("button", { name: /salvar/i })[0]);

    await waitFor(() => expect(mocks.handleSubmit).toHaveBeenCalled());
    expect(mocks.onRequestClose).not.toHaveBeenCalled();
  });

  it("Salvar barrado pela validação nem chega a gravar", async () => {
    mocks.validateProductForm.mockReturnValue({ errors: { barcode: true }, firstErrorElementId: null });
    renderScreen();

    fireEvent.click(screen.getAllByRole("button", { name: /salvar/i })[0]);

    expect(mocks.handleSubmit).not.toHaveBeenCalled();
    expect(mocks.onRequestClose).not.toHaveBeenCalled();
  });

  it("Avançar grava e CONTINUA na tela, na aba seguinte", async () => {
    // É a diferença entre os dois botões: terminar o cadastro e continuar nele.
    renderScreen();

    fireEvent.click(screen.getAllByRole("button", { name: /avançar/i })[0]);

    await waitFor(() => expect(mocks.handleSubmit).toHaveBeenCalled());
    expect(mocks.onRequestClose).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: /estoque/i }).getAttribute("aria-selected")).toBe("true"),
    );
  });
});

// `fireEvent` devolve `false` quando alguém cancelou o evento. No navegador,
// cancelar o keydown do Enter é o que impede o envio implícito do formulário —
// o jsdom não o simula, então é o cancelamento que se afirma aqui.
describe("ProductDetailScreen — o Enter do leitor de código de barras", () => {
  beforeEach(() => vi.clearAllMocks());

  it("o bip no campo do código não salva: o Enter do fim é cancelado", () => {
    // Relato do dono (23/09/2026): no cadastro vindo da compra, o bip salvava
    // o produto sozinho e a entrada de estoque não era lançada.
    renderScreen(vindoDaCompra);
    const campo = screen.getByLabelText("Código de barras");

    expect(fireEvent.keyDown(campo, { key: "Enter" })).toBe(false);
    // As outras teclas seguem normais — o código continua sendo digitado.
    expect(fireEvent.keyDown(campo, { key: "7" })).toBe(true);
    expect(mocks.handleSubmit).not.toHaveBeenCalled();
  });

  it("o Enter da modal de entrada (portal, form próprio) continua enviando a entrada", () => {
    render(
      <ProductDetailScreen
        editor={fakeEditor()}
        initialTab="estoque"
        onRequestClose={mocks.onRequestClose}
        onDeleted={mocks.onDeleted}
      />,
    );

    expect(fireEvent.keyDown(screen.getByLabelText("Quantidade da entrada"), { key: "Enter" })).toBe(true);
  });
});

describe("ProductDetailScreen — botões do topo", () => {
  it("não encolhem ao lado de um nome comprido (o Avançar descia de linha)", () => {
    // Desde 06/10/2026 os botões do topo moram num embrulho que some no celular;
    // sem `shrink-0` nele, o nome em `text-3xl` espremia os botões no computador.
    renderScreen();

    const embrulho = screen.getByTestId("product-detail-top-actions");
    expect(embrulho.className).toContain("shrink-0");
    expect(embrulho.className).toContain("hidden");
  });
});

describe("ProductDetailScreen — o menu de ações (20/12/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.activePromotion.current = null;
    mocks.validateProductForm.mockReturnValue({ errors: {}, firstErrorElementId: null });
    mocks.aboveCoreLineItems.mockReturnValue({ itens: [], maiorPreco: null });
  });

  function abrirMenu() {
    fireEvent.pointerDown(
      screen.getByLabelText("Ações do produto"),
      new PointerEvent("pointerdown", { ctrlKey: false, button: 0 }),
    );
  }

  it("'Cadastrar promoção' leva à tela de promoções com o produto escolhido", async () => {
    renderScreen({ isDirty: false });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /cadastrar promoção/i }));

    expect(mocks.navigate).toHaveBeenCalledWith("/marketing/promocoes/nova?produto=7&nome=CANECA");
  });

  it("com promoção valendo, 'Editar promoção' abre o detalhe dela", async () => {
    mocks.activePromotion.current = { id: 31, kind: "daily" };
    renderScreen({ isDirty: false });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /editar promoção/i }));

    expect(mocks.navigate).toHaveBeenCalledWith("/marketing/promocoes/31");
  });

  it("com alterações por salvar, não sai: sairia levando o que foi digitado", async () => {
    renderScreen({ isDirty: true });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /cadastrar promoção/i }));

    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("'Histórico' troca para a aba de histórico", async () => {
    renderScreen({ isDirty: false });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /histórico/i }));

    expect(await screen.findByText("histórico do grupo 7")).toBeTruthy();
  });

  it("cadastro novo não tem o menu — não há o que corrigir, excluir nem promover", () => {
    renderScreen({ editingGroupId: null });

    expect(screen.queryByLabelText("Ações do produto")).toBeNull();
  });

  it("excluído pelo menu, avisa a página para fechar o detalhe", async () => {
    const handleDeleteProductGroup = vi.fn().mockResolvedValue(true);
    renderScreen({ isDirty: false, handleDeleteProductGroup });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /excluir/i }));
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(mocks.onDeleted).toHaveBeenCalledTimes(1));
    expect(handleDeleteProductGroup).toHaveBeenCalledWith(7);
  });

  it("exclusão que falha mantém o detalhe aberto", async () => {
    const handleDeleteProductGroup = vi.fn().mockResolvedValue(false);
    renderScreen({ isDirty: false, handleDeleteProductGroup });
    abrirMenu();

    fireEvent.click(await screen.findByRole("menuitem", { name: /excluir/i }));
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(handleDeleteProductGroup).toHaveBeenCalled());
    expect(mocks.onDeleted).not.toHaveBeenCalled();
  });
});
