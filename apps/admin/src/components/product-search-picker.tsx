import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useDebounce } from "@workspace/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@workspace/ui";
import { Command, CommandEmpty, CommandInput, CommandList } from "@workspace/ui";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui";
import { getProductsPage } from "@/services/products.service";
import { toProductSearchOption, type ProductSearchOption } from "./product-search-option";
import { ProductSearchResults } from "./product-search-results";

export type { ProductSearchOption };

/** Quantos produtos a busca traz por vez. */
const SEARCH_LIMIT = 20;

type ProductSearchPickerProps = {
  /** Chamado quando o operador escolhe um produto. */
  onSelect: (product: ProductSearchOption) => void;
  /** IDs já presentes no rascunho, só para marcar visualmente. */
  selectedIds: number[];
  disabled?: boolean;
  /** Texto do gatilho quando nada foi escolhido ainda. */
  placeholder?: string;
  /**
   * Deixa o produto inativo de fora, no servidor: a Nova venda (o dono decidiu em
   * 06/10/2026 que inativo não se vende pelo painel). Compra e baixa enxergam todos.
   */
  excludeInactive?: boolean;
};

/**
 * ProductSearchPicker
 *
 * Busca de produto no molde do `TagMultiSelect`: `Command` com `shouldFilter`
 * desligado, porque quem filtra é a API — o catálogo passa de mil itens e não
 * cabe inteiro no navegador, muito menos dentro de um `Select`.
 *
 * Mora em `components/` e não numa feature porque baixa e entrada de estoque
 * fazem a mesma pergunta ao mesmo endpoint; duas cópias divergiriam no dia em
 * que uma delas ganhasse filtro por status ou por grupo.
 *
 * As linhas (foto, preço, estoque) são do `ProductSearchResults`.
 *
 * **O Enter do leitor de código espera a resposta** (varredura de 26/12/2026). O
 * bipe termina com Enter em milésimos, antes de a busca sair: a lista na tela
 * ainda é a anterior, e o `cmdk` escolheria o destacado dela — o cadastro mais
 * novo da loja, e não o produto bipado. O Enter dispara a busca na hora e só
 * escolhe sozinho o produto cujo código é IGUAL ao digitado.
 */
export function ProductSearchPicker({
  onSelect,
  selectedIds,
  disabled,
  placeholder = "Buscar produto por nome ou código de barras...",
  excludeInactive = false,
}: ProductSearchPickerProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const typed = search.trim();
  const searched = useDebounce(typed, 300);
  /** O texto que recebeu Enter e espera a resposta. Mudar o texto ou fechar desiste. */
  const awaitedRef = useRef<string | null>(null);
  // Lido DEPOIS da viagem: a compra pode ter mudado enquanto a resposta não vinha.
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  useEffect(
    () => () => {
      awaitedRef.current = null;
    },
    [],
  );

  const searchQuery = (term: string) => ({
    queryKey: ["products-search", term, excludeInactive],
    queryFn: () => getProductsPage({ search: term || undefined, limit: SEARCH_LIMIT, excludeInactive }),
  });

  const { data: productsPage, isFetching } = useQuery({ ...searchQuery(searched), enabled: open });

  const options: ProductSearchOption[] = (productsPage?.data ?? []).map(toProductSearchOption);

  function handleSearchChange(text: string) {
    awaitedRef.current = null;
    setSearch(text);
  }

  function handleOpenChange(next: boolean) {
    awaitedRef.current = null;
    setOpen(next);
  }

  function handleSelect(product: ProductSearchOption) {
    awaitedRef.current = null;
    onSelectRef.current(product);
    setSearch("");
    setOpen(false);
  }

  /** Escolhe o produto de código idêntico. O servidor busca por "contém": sem igual, só mostra a lista. */
  async function chooseByBarcode(code: string) {
    awaitedRef.current = code;
    let products;
    try {
      products = (await queryClient.fetchQuery(searchQuery(code))).data;
    } catch {
      // A mesma consulta alimenta a lista, que fica vazia: não há o que escolher.
      return;
    }
    if (awaitedRef.current !== code) return;

    awaitedRef.current = null;
    const matches = products.filter((product) => product.barcode === code);
    if (matches.length === 1) handleSelect(toProductSearchOption(matches[0]));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" || !typed) return;

    // A linha destacada só vale se a lista na tela já for a do texto digitado.
    const listIsCurrent = searched === typed && productsPage !== undefined;
    if (listIsCurrent && event.currentTarget.querySelector('[cmdk-item][aria-selected="true"]')) return;

    // Cancelado aqui, o Enter não chega ao `cmdk`.
    event.preventDefault();
    void chooseByBarcode(typed);
  }

  return (
    // `modal`: as três telas que usam a busca (compra, recebimento e baixa) a
    // abrem DENTRO de um diálogo, e a lista vai para um portal fora dele. O
    // diálogo trava a rolagem de tudo o que está fora da caixa dele, e a roda
    // do mouse morria na lista — a barra aparecia, mas só andava arrastada
    // (relatado pelo dono em 06/10/2026). Modal, a busca vira a trava mais
    // recente, e a rolagem vale dentro dela.
    <Popover open={open} onOpenChange={handleOpenChange} modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between bg-background font-normal"
        >
          {/* `truncate` + `min-w-0`: o botão do kit não quebra linha, e o texto
              de ~85 letras do recebimento ("Veio uma variação que não estava no
              pedido?...") vazava ~250px no celular, fazendo o diálogo inteiro
              deslizar de lado. */}
          <span className="min-w-0 truncate text-muted-foreground">{placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command shouldFilter={false} onKeyDown={handleKeyDown}>
          <CommandInput value={search} onValueChange={handleSearchChange} placeholder="Buscar produto..." />
          {/* Mais alta que os 300px do kit: com a miniatura a linha cresce, e
              cinco produtos por vez é pouco para comparar parecidos. */}
          <CommandList className="max-h-[360px]">
            <CommandEmpty>{isFetching ? "Buscando produtos..." : "Nenhum produto encontrado."}</CommandEmpty>
            <ProductSearchResults options={options} selectedIds={selectedIds} onSelect={handleSelect} />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
