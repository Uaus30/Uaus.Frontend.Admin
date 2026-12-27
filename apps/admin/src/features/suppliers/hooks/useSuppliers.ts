import { useEffect, useMemo, useState } from "react";
import { useDebounce } from "@workspace/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@workspace/ui";
import { describeApiError, formatAmountInput, parseAmountOrNull } from "@workspace/core";
import { orderCatalogByName } from "@/lib/select-options";
import {
  SUPPLIER_STATUS,
  enumCode,
  getGetSuppliersQueryKey,
  useCreateSupplier,
  useDeleteSupplier,
  useGetSuppliers,
  useGetSupplierStatusOptions,
  useUpdateSupplier,
  type SupplierDto,
  type SupplierStatusCode,
} from "@workspace/api-client-react";
import { usePageInRange, useScreenPage, useScreenState } from "@/hooks/use-screen-state";
import { emptySupplierForm, normalizeStatusName, randomColor } from "../constants";
import type { SupplierForm } from "../types";
import { useApiErrorToast } from "@/hooks/use-api-error-toast";

/**
 * Hook customizado para gerenciar a lógica de negócios da feature de Fornecedores.
 *
 * A listagem, o enum de status e as três mutações vêm do api-client. O que
 * sobra aqui é o que é da tela: busca com debounce, filtro de status, o
 * formulário e a regra de qual status o cadastro assume por padrão.
 */
export function useSuppliers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [searchVal, setSearchVal] = useScreenState("suppliers.search", "");
  const search = useDebounce(searchVal, 300);
  const [statusFilter, setStatusFilterState] = useScreenState("suppliers.status", "all");

  /**
   * Troca o filtro de status e volta para a primeira página.
   *
   * O reset acontece AQUI, e não num efeito: a página 3 do conjunto anterior
   * pode nem existir no novo, e resolver isso reagindo à mudança encadearia uma
   * renderização a mais — é o que a regra `set-state-in-effect` alerta.
   */
  function setStatusFilter(next: string) {
    setStatusFilterState(next);
    setPage(1);
  }
  const [limit, setLimit] = useScreenState("suppliers.limit", 20);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [form, setForm] = useState<SupplierForm>(() => emptySupplierForm(""));

  // Reseta a página ao buscar
  const [page, setPage] = useScreenPage("suppliers.page", [search]);

  // Consulta das opções de status
  const { data: statusOptions = [] } = useGetSupplierStatusOptions();

  const statusLabelById = useMemo(
    () => Object.fromEntries(statusOptions.map((item) => [item.id, item.name])),
    [statusOptions],
  );

  const selectableSupplierStatusOptions = useMemo(
    () =>
      orderCatalogByName(
        statusOptions.filter(
          (item) => item.allowSelect && ["ativo", "inativo"].includes(normalizeStatusName(item.name)),
        ),
      ),
    [statusOptions],
  );

  const activeStatusValue = useMemo(
    () =>
      selectableSupplierStatusOptions
        .find((item) => normalizeStatusName(item.name) === "ativo")
        ?.id.toString() ?? "",
    [selectableSupplierStatusOptions],
  );

  // Garante que o status do formulário tenha o valor ativo por padrão
  useEffect(() => {
    if (!modalOpen || !activeStatusValue || selectableSupplierStatusOptions.length === 0) return;

    setForm((current) => {
      const statusIsAllowed = selectableSupplierStatusOptions.some(
        (item) => String(item.id) === current.status,
      );
      if (statusIsAllowed) return current;
      return { ...current, status: activeStatusValue };
    });
  }, [activeStatusValue, modalOpen, selectableSupplierStatusOptions]);

  // O status vai para o SERVIDOR e entra na queryKey. Antes ele era aplicado
  // depois, sobre a página já paginada: filtrar por "Inativo" numa base de 200
  // fornecedores mostrava só os inativos que por acaso caíram nos 20 da página
  // corrente, e o contador de páginas continuava contando todos.
  const statusParam = statusFilter === "all" ? undefined : Number(statusFilter);

  const {
    data: suppliersPage,
    isLoading,
    isError,
    error,
  } = useGetSuppliers({ search, status: statusParam, page, limit });
  usePageInRange(page, setPage, suppliersPage?.totalPages);

  // O aviso de servidor fora do ar é o mesmo em toda tela — mora num hook só.
  useApiErrorToast(isError, error);

  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();
  const deleteSupplier = useDeleteSupplier();

  const saving = createSupplier.isPending || updateSupplier.isPending;

  // O filtro já foi aplicado pelo servidor — aqui só se lê o que veio.
  const suppliers = suppliersPage?.data ?? [];

  /**
   * Invalida o PREFIXO do recurso, não a combinação de parâmetros da tela.
   *
   * Sob `["suppliers"]` estão todas as páginas, todas as buscas e também o
   * catálogo completo que outras telas leem. Invalidar só a página corrente
   * deixava a lista de fornecedores do lançamento de estoque com o nome antigo.
   */
  async function invalidateSuppliers() {
    await queryClient.invalidateQueries({ queryKey: getGetSuppliersQueryKey() });
  }

  /**
   * Abre a modal de cadastro/edição de fornecedor.
   *
   * @param supplier Fornecedor a ser carregado em modo de edição (opcional).
   */
  function handleOpenModal(supplier?: SupplierDto) {
    if (supplier) {
      setEditingId(supplier.id);
      // A API manda o status pelo NOME ("Inactive") e as opções do select são
      // códigos ("1", "2"). Sem o `enumCode`, o inativo não casava com opção
      // nenhuma, caía em Ativo — e o próximo Salvar reativava o fornecedor.
      const statusCode = enumCode(supplier.status, SUPPLIER_STATUS);
      const supplierStatus = String(statusCode);
      // Com o catálogo de status ainda carregando não há opção para conferir.
      // Cair no padrão aqui deixava o status vazio, o efeito acima o trocava
      // por Ativo quando as opções chegavam — e salvar reativava o inativo.
      // Status conhecido fica como veio do servidor; o efeito confere depois.
      const statusIsAllowed =
        selectableSupplierStatusOptions.length > 0
          ? selectableSupplierStatusOptions.some((item) => String(item.id) === supplierStatus)
          : statusCode === SUPPLIER_STATUS.Active || statusCode === SUPPLIER_STATUS.Inactive;

      setForm({
        name: supplier.name || "",
        corporateName: supplier.corporateName || "",
        document: supplier.document || "",
        salesRepresentative: supplier.salesRepresentative || "",
        phone: supplier.phone || "",
        email: supplier.email || "",
        minimumPurchaseValue:
          supplier.minimumPurchaseValue == null ? "" : formatAmountInput(supplier.minimumPurchaseValue),
        status: statusIsAllowed ? supplierStatus : activeStatusValue,
        city: supplier.city || "",
        state: supplier.state || "",
        avatarColor: supplier.avatarColor || randomColor(),
        description: supplier.description || "",
        isRecurring: supplier.isRecurring,
        // Ausente só num backend anterior ao tipo: o formulário fica sem tipo e
        // a edição não o manda — o servidor mantém o que tem.
        type: supplier.type ?? "",
      });
    } else {
      setEditingId(null);
      setForm(emptySupplierForm(activeStatusValue));
    }

    setModalOpen(true);
  }

  /**
   * Envia os dados do formulário de fornecedor para cadastrar ou atualizar.
   *
   * @param formData Objeto com os campos do formulário preenchidos.
   */
  async function handleSubmitSupplier(formData: SupplierForm) {
    // Vazio não é zero: o mínimo é obrigatório, e zero (sem mínimo) se digita.
    const minimumPurchaseValue = formData.minimumPurchaseValue.trim()
      ? parseAmountOrNull(formData.minimumPurchaseValue)
      : null;
    if (!formData.name.trim() || minimumPurchaseValue === null || minimumPurchaseValue < 0) {
      toast({
        title: "Preencha os campos obrigatórios",
        description: "Informe o nome do fornecedor e o valor mínimo de compra.",
        variant: "destructive",
      });
      return;
    }

    // O tipo é obrigatório no cadastro NOVO (14/10/2026) — sem ele a API responde
    // 400, e a recusa chegaria como toast genérico. Na edição ele é opcional:
    // ausente, o servidor mantém o gravado.
    if (!editingId && !formData.type) {
      toast({
        title: "Escolha o tipo do fornecedor",
        description:
          "Atacado, Distribuidor, Fábrica, Marketplace, Varejo ou Outros — ele muda regras de compra e de estoque.",
        variant: "destructive",
      });
      return;
    }

    const statusValue = formData.status || activeStatusValue;
    if (!statusValue) {
      toast({
        title: "Status indisponível",
        description: "Aguarde as opções de status carregarem para salvar.",
        variant: "destructive",
      });
      return;
    }

    try {
      const data = {
        name: formData.name.trim(),
        corporateName: formData.corporateName.trim() || null,
        document: formData.document.trim() || null,
        salesRepresentative: formData.salesRepresentative.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        minimumPurchaseValue,
        status: Number(statusValue) as SupplierStatusCode,
        city: formData.city.trim(),
        state: formData.state,
        avatarColor: formData.avatarColor,
        description: formData.description.trim() || null,
        isRecurring: formData.isRecurring,
      };

      if (editingId) {
        await updateSupplier.mutateAsync({
          id: editingId,
          data: formData.type ? { ...data, type: formData.type } : data,
        });
        toast({ title: "Fornecedor atualizado." });
      } else if (formData.type) {
        await createSupplier.mutateAsync({ data: { ...data, type: formData.type } });
        toast({ title: "Fornecedor cadastrado." });
      }

      await invalidateSuppliers();
      setModalOpen(false);
    } catch (error) {
      toast({
        title: "Erro ao salvar fornecedor",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
    }
  }

  /**
   * Remove um fornecedor do sistema.
   *
   * A confirmação NÃO acontece aqui: quem pergunta é o `ConfirmDialog` da
   * tabela. O `window.confirm` que morava nesta função travava a thread do
   * navegador, ignorava o tema e não tinha como ser coberto por teste — o teste
   * de exclusão precisava dublar `window.confirm` para chegar até a chamada.
   *
   * @param id Identificador do fornecedor a ser removido.
   */
  async function handleDeleteSupplier(id: number) {
    try {
      await deleteSupplier.mutateAsync({ id });
      await invalidateSuppliers();
      toast({ title: "Fornecedor removido." });
    } catch (error) {
      toast({
        title: "Erro ao remover fornecedor",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
    }
  }

  return {
    searchVal,
    setSearchVal,
    statusFilter,
    setStatusFilter,
    page,
    setPage,
    limit,
    setLimit,
    modalOpen,
    setModalOpen,
    editingId,
    saving,
    form,
    statusOptions,
    statusLabelById,
    selectableSupplierStatusOptions,
    activeStatusValue,
    suppliersPage,
    isLoading,
    isError,
    error,
    suppliers,
    handleOpenModal,
    handleSubmitSupplier,
    handleDeleteSupplier,
  };
}
