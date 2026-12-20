import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PRODUCT_STATUS } from "@workspace/api-client-react";
import { ProductTable } from "../ProductTable";
import { productDetailPathname } from "../../product-detail-route";
import type { ProductTableRow } from "../../types";

/** Uma linha da listagem, no formato que a tabela consome. */
function row(overrides: Partial<ProductTableRow> = {}): ProductTableRow {
  return {
    id: 987,
    productGroupId: 825,
    name: "COPO INFANTIL PLÁSTICO COM ESTAMPA",
    productName: "COPO INFANTIL PLÁSTICO COM ESTAMPA",
    description: null,
    barcode: "7891234567890",
    price: 9.9,
    costPrice: 5,
    stock: 3,
    minStock: 0,
    status: PRODUCT_STATUS.Active,
    variationCount: 2,
    variations: [
      {
        id: 986,
        name: "COPO INFANTIL PLÁSTICO COM ESTAMPA [AZUL]",
        price: 9.9,
        stock: 3,
        status: PRODUCT_STATUS.Active,
      },
      {
        id: 987,
        name: "COPO INFANTIL PLÁSTICO COM ESTAMPA [VERDE]",
        price: 11.5,
        stock: 12,
        status: PRODUCT_STATUS.Inactive,
      },
    ],
    productGroup: {
      id: 825,
      name: "COPO INFANTIL PLÁSTICO COM ESTAMPA",
      description: null,
      hasVariations: true,
      stockPerVariation: false,
      showOnSite: true,
      notes: null,
    },
    category: { id: 5, name: "Utilidades" },
    department: { id: 2, name: "Casa" },
    tags: [],
    images: [],
    ...overrides,
  };
}

function renderTable(overrides: Partial<React.ComponentProps<typeof ProductTable>> = {}) {
  const onEdit = vi.fn();

  render(
    <ProductTable
      isLoading={false}
      search=""
      setSearch={vi.fn()}
      setDepartmentId={vi.fn()}
      departments={[]}
      setCategoryId={vi.fn()}
      categories={[]}
      setStatus={vi.fn()}
      statusOptions={[]}
      onResetFilters={vi.fn()}
      page={1}
      setPage={vi.fn()}
      limit={20}
      setLimit={vi.fn()}
      totalPages={1}
      productPageTotal={1}
      enrichedProducts={[row()]}
      onEdit={onEdit}
      onDelete={vi.fn()}
      {...overrides}
    />,
  );

  return { onEdit };
}

describe("ProductTable — nome do produto", () => {
  afterEach(cleanup);

  it("o nome é um link para o detalhe do GRUPO", () => {
    // Regressão: o nome era um `<td onClick>`. Ctrl+clique, botão do meio e
    // "abrir em nova aba" do menu do navegador não passam por onClick — a
    // listagem prendia a pessoa numa aba só.
    renderTable();

    const link = screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" });

    // O id da rota é o do GRUPO (825), não o do produto representante (987).
    // `getAttribute`, e não `toHaveAttribute`: este repo não carrega os matchers
    // do jest-dom.
    expect(link.getAttribute("href")).toBe(productDetailPathname(825));
  });

  it("clique simples abre pela SPA, sem deixar o navegador navegar", () => {
    const { onEdit } = renderTable();

    const link = screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" });
    const evento = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(evento);

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(evento.defaultPrevented).toBe(true);
  });

  it("ctrl+clique NÃO abre na SPA — quem abre a nova aba é o navegador", () => {
    const { onEdit } = renderTable();

    const link = screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" });
    fireEvent.click(link, { ctrlKey: true });

    // Chamar `onEdit` aqui trocaria a tela ANTES de a nova aba abrir, e o
    // `preventDefault` que vem junto cancelaria a aba que a pessoa pediu.
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("cmd+clique também é do navegador", () => {
    const { onEdit } = renderTable();

    const link = screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" });
    fireEvent.click(link, { metaKey: true });

    expect(onEdit).not.toHaveBeenCalled();
  });

  it("shift+clique abre em janela nova, também sem a SPA no caminho", () => {
    const { onEdit } = renderTable();

    const link = screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" });
    fireEvent.click(link, { shiftKey: true });

    expect(onEdit).not.toHaveBeenCalled();
  });
});

describe("ProductTable — variações aninhadas", () => {
  afterEach(cleanup);

  it("o rótulo VARIAÇÕES abre a lista embaixo da linha, somente leitura", () => {
    // Pedido do dono (12/09/2026): a linha resume o grupo (preço de uma
    // variação, soma do estoque) e não dizia o que havia dentro. Abrir exigia
    // entrar no cadastro.
    // O estoque da linha é a SOMA (3 + 12), como o servidor manda desde
    // 12/09/2026 — por isso ele não colide com o de nenhuma variação.
    renderTable({ enrichedProducts: [row({ stock: 15 })] });

    // Duas entradas, no preço e no estoque — as duas colunas em que a linha
    // resume várias variações — e a terceira no resumo que o celular mostra
    // embaixo do nome (30/09/2026), onde essas colunas somem.
    const botoes = screen.getAllByRole("button", { name: /variações/i });
    expect(botoes.length).toBe(3);
    expect(screen.queryByRole("columnheader", { name: /^variação$/i })).toBeNull();

    fireEvent.click(botoes[0]);

    expect(screen.getByRole("columnheader", { name: /^variação$/i })).toBeTruthy();
    // Duas vezes cada: na lista empilhada do celular e na tabela do computador
    // (06/10/2026) — uma das duas some por CSS.
    expect(screen.getAllByText("COPO INFANTIL PLÁSTICO COM ESTAMPA [AZUL]")).toHaveLength(2);
    expect(screen.getAllByText("COPO INFANTIL PLÁSTICO COM ESTAMPA [VERDE]")).toHaveLength(2);
    // O estoque da linha é a soma; o de cada variação vai na sublista.
    // Na coluna e no resumo do celular.
    expect(screen.getAllByText("15 un")).toHaveLength(2);
    expect(screen.getAllByText("3 un")).toHaveLength(2);
    expect(screen.getAllByText("12 un")).toHaveLength(2);
    // Categoria e etiquetas ficaram de fora da sublista a pedido do dono: a
    // categoria repetiria a da linha de cima em toda variação.
    const sublista = screen.getByRole("columnheader", { name: /^variação$/i }).closest("table")!;
    expect(
      within(sublista)
        .getAllByRole("columnheader")
        .map((coluna) => coluna.textContent),
    ).toEqual(["Variação", "Departamento", "Preço", "Estoque", "Status"]);
  });

  it("clicar de novo fecha", () => {
    renderTable();

    const botao = screen.getAllByRole("button", { name: /variações/i })[1];
    fireEvent.click(botao);
    expect(screen.getAllByText("COPO INFANTIL PLÁSTICO COM ESTAMPA [AZUL]").length).toBeGreaterThan(0);

    fireEvent.click(botao);
    expect(screen.queryAllByText("COPO INFANTIL PLÁSTICO COM ESTAMPA [AZUL]")).toHaveLength(0);
  });

  it("produto simples não tem o que abrir", () => {
    renderTable({
      enrichedProducts: [
        row({
          variationCount: 1,
          variations: [],
          productGroup: {
            id: 825,
            name: "COPO INFANTIL PLÁSTICO COM ESTAMPA",
            description: null,
            hasVariations: false,
            stockPerVariation: false,
            showOnSite: true,
            notes: null,
          },
        }),
      ],
    });

    expect(screen.queryByRole("button", { name: /variações/i })).toBeNull();
  });
});

describe("ProductTable — Corrigir estoque no menu da linha", () => {
  afterEach(cleanup);

  /** O menu de contexto (clique direito) tem os mesmos itens do menu de três pontos. */
  function abrirMenuDaLinha() {
    fireEvent.contextMenu(screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" }));
  }

  it("não aparece sem o onStockCount", () => {
    renderTable();
    abrirMenuDaLinha();

    expect(screen.getByRole("menuitem", { name: /editar/i })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: /corrigir estoque/i })).toBeNull();
  });

  it("não oferece mais o item Estoque — a entrada é pela aba Estoque do detalhe (23/09/2026)", () => {
    renderTable({ onStockCount: vi.fn() });
    abrirMenuDaLinha();

    const itens = screen.getAllByRole("menuitem").map((item) => item.textContent?.trim());
    expect(itens).toContain("Corrigir estoque");
    expect(itens).not.toContain("Estoque");
  });

  it("abre a contagem da linha clicada", () => {
    const onStockCount = vi.fn();
    renderTable({ onStockCount });
    abrirMenuDaLinha();

    fireEvent.click(screen.getByRole("menuitem", { name: /corrigir estoque/i }));

    expect(onStockCount).toHaveBeenCalledWith(expect.objectContaining({ productGroupId: 825 }));
  });

  it("grupo sem produto nenhum não oferece a contagem — não há SKU para contar", () => {
    renderTable({ onStockCount: vi.fn(), enrichedProducts: [row({ id: 0, variations: [] })] });
    abrirMenuDaLinha();

    expect(screen.queryByRole("menuitem", { name: /corrigir estoque/i })).toBeNull();
  });
});

describe("ProductTable — banners de destaque no menu da linha (04/11/2026)", () => {
  afterEach(cleanup);

  function itensDoMenu() {
    fireEvent.contextMenu(screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" }));
    return screen.getAllByRole("menuitem").map((item) => item.textContent?.trim());
  }

  it("sem promoção nem compra da semana, só o banner de novidade — o padrão", () => {
    renderTable({ onSpotlight: vi.fn() });

    const itens = itensDoMenu();
    expect(itens).toContain("Banner de novidade");
    expect(itens).not.toContain("Banner promocional");
    expect(itens).not.toContain("Banner de reposição");
  });

  it("com promoção ativa no preço da linha, oferece o promocional; com compra da semana, a reposição", () => {
    renderTable({
      onSpotlight: vi.fn(),
      enrichedProducts: [
        row({
          isRecentRestock: true,
          shelf: { kind: "combo", price: 9.9, offer: "3 por R$ 25,00", promotion: {} as never },
        }),
      ],
    });

    expect(itensDoMenu()).toEqual(
      expect.arrayContaining(["Banner de novidade", "Banner promocional", "Banner de reposição"]),
    );
  });

  it("o item pede o banner do produto da linha, no tipo escolhido", () => {
    const onSpotlight = vi.fn();
    renderTable({ onSpotlight, enrichedProducts: [row({ isRecentRestock: true })] });
    itensDoMenu();

    fireEvent.click(screen.getByRole("menuitem", { name: /banner de reposição/i }));

    expect(onSpotlight).toHaveBeenCalledWith(expect.objectContaining({ productGroupId: 825 }), "restock");
  });

  it("sem o onSpotlight, os itens não aparecem", () => {
    renderTable();

    expect(itensDoMenu()).not.toContain("Banner de novidade");
  });
});

describe("ProductTable — coluna de estoque (04/10/2026)", () => {
  afterEach(cleanup);

  /** A célula de estoque do computador — a do celular repete o número. */
  function celulaDeEstoque() {
    return screen.getAllByText("3 un")[0];
  }

  it("só pinta de vermelho o controlado que chegou ao mínimo — não mais 'menos de 10'", () => {
    renderTable({
      enrichedProducts: [row({ productGroup: { ...row().productGroup, hasVariations: false } })],
    });
    expect(celulaDeEstoque().className).not.toContain("text-destructive");

    cleanup();
    renderTable({
      enrichedProducts: [
        row({ atMinimumStock: true, productGroup: { ...row().productGroup, hasVariations: false } }),
      ],
    });
    expect(celulaDeEstoque().className).toContain("text-destructive");
  });

  it("'Comprar!' aparece para quem está no relatório de estoque baixo", () => {
    renderTable({ enrichedProducts: [row({ needsRestock: true })] });

    expect(screen.getAllByText("Comprar!").length).toBeGreaterThan(0);
    expect(screen.queryByText("Comprado")).toBeNull();
  });

  it("'Comprado' prevalece sobre 'Comprar!' quando há compra a caminho", () => {
    renderTable({ enrichedProducts: [row({ needsRestock: true, purchaseInTransit: true })] });

    expect(screen.getAllByText("Comprado").length).toBeGreaterThan(0);
    expect(screen.queryByText("Comprar!")).toBeNull();
  });
});

describe("ProductTable — preço no resumo do celular (06/10/2026)", () => {
  afterEach(cleanup);

  it("o preço do produto simples se edita também no resumo embaixo do nome", () => {
    // Preço é o que o dono mais corrige pelo celular; o resumo era só leitura, e
    // com o corte no `lg` a edição rápida sumia até do tablet.
    const onUpdatePrice = vi.fn().mockResolvedValue(undefined);
    const simples = row({ price: 10, productGroup: { ...row().productGroup, hasVariations: false } });
    renderTable({ enrichedProducts: [simples], onUpdatePrice });

    // Um campo na coluna (computador) e outro no resumo (celular e tablet).
    const campos = screen.getAllByLabelText("Preço de venda");
    expect(campos).toHaveLength(2);

    const doResumo = campos[0].closest("td")!.className.includes("lg:table-cell") ? campos[1] : campos[0];
    fireEvent.focus(doResumo);
    fireEvent.change(doResumo, { target: { value: "12,50" } });
    fireEvent.blur(doResumo);

    expect(onUpdatePrice).toHaveBeenCalledWith(simples, 12.5);
  });

  it("no grupo com variações o resumo só mostra o preço — cada variação tem o seu", () => {
    renderTable();

    expect(screen.queryByLabelText("Preço de venda")).toBeNull();
  });
});

describe("ProductTable — promoção no menu da linha (20/12/2026)", () => {
  afterEach(cleanup);

  function abrirMenu() {
    fireEvent.contextMenu(screen.getByRole("link", { name: "COPO INFANTIL PLÁSTICO COM ESTAMPA" }));
  }

  it("sem promoção valendo, oferece 'Cadastrar promoção' e entrega o produto da linha", () => {
    const onPromotion = vi.fn();
    renderTable({ onPromotion });
    abrirMenu();

    expect(screen.queryByRole("menuitem", { name: /editar promoção/i })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: /cadastrar promoção/i }));

    expect(onPromotion).toHaveBeenCalledWith(expect.objectContaining({ productGroupId: 825 }), null);
  });

  it("com promoção valendo, o item vira 'Editar promoção' e entrega o id dela", () => {
    const onPromotion = vi.fn();
    renderTable({ onPromotion, enrichedProducts: [row({ activePromotionId: 31 })] });
    abrirMenu();

    expect(screen.queryByRole("menuitem", { name: /cadastrar promoção/i })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: /editar promoção/i }));

    expect(onPromotion).toHaveBeenCalledWith(expect.objectContaining({ productGroupId: 825 }), 31);
  });

  it("sem o onPromotion, o item não aparece", () => {
    renderTable();
    abrirMenu();

    expect(screen.queryByRole("menuitem", { name: /promoção/i })).toBeNull();
  });
});
