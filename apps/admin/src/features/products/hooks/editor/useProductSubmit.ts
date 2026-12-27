import { useToast } from "@workspace/ui";
import {
  saveProductGroupWithProducts,
  type SaveProductGroupProductPayload,
} from "@workspace/api-client-react";
import { buildPublicImageUrl } from "@/services/core";
import { syncProductTags, syncProductGroupImages } from "@/services/products.service";
import { createImageFromFile } from "@/services/images.service";
import { chaveDaCombinacao } from "../../lib/variationNames";
import { gradesDasVariacoes } from "../../lib/variationGrades";
import type {
  LocalImage,
  ProductGroupForm,
  ProductEditorForm,
  SavedBaseline,
  VariationDraft,
} from "../../types";
import { describeApiError } from "@workspace/core";
import { GRADE_TYPE } from "@workspace/api-client-react";
import { isPriceEdited, withServerPrice } from "../../lib/serverPrice";
import { applyStockControlChoice, stockControlPayload } from "../../lib/stockControlChoice";

export interface UseProductSubmitProps {
  form: ProductGroupForm;
  editingGroupId: number | null;
  setEditingGroupId: React.Dispatch<React.SetStateAction<number | null>>;
  productEditor: ProductEditorForm;
  setProductEditor: React.Dispatch<React.SetStateAction<ProductEditorForm>>;
  variationDrafts: VariationDraft[];
  setVariationDrafts: React.Dispatch<React.SetStateAction<VariationDraft[]>>;
  images: LocalImage[];
  setImages: React.Dispatch<React.SetStateAction<LocalImage[]>>;
  setActiveVariationKey: React.Dispatch<React.SetStateAction<string | null>>;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  invalidateProductQueries: (groupId?: number | null) => Promise<void>;
  refetchGroupProducts: () => Promise<any>;
  productTags: any[];
  getStatusNumber: (statusVal: any) => number;
  markClean: () => void;
  /** O site e a galeria como o servidor os tinha — ver `useProductEditor.savedBaseline`. */
  savedBaseline: SavedBaseline | null;
  setSavedBaseline: React.Dispatch<React.SetStateAction<SavedBaseline | null>>;
  setForm: React.Dispatch<React.SetStateAction<ProductGroupForm>>;
  /**
   * Salvar trocou o código de um cadastro COM venda (22/10/2026): o produto
   * ganhou a variação do código novo, e a tela recarrega as variações do grupo.
   */
  onBarcodeSplit: (newProductId: number) => Promise<void>;
}

/** A galeria da tela é a mesma que abriu: mesmas fotos, na mesma ordem, nenhuma nova. */
function mesmaGaleria(images: LocalImage[], imageIds: number[]): boolean {
  return (
    images.length === imageIds.length && images.every((image, index) => image.imageId === imageIds[index])
  );
}

export function useProductSubmit({
  form,
  editingGroupId,
  setEditingGroupId,
  productEditor,
  setProductEditor,
  variationDrafts,
  setVariationDrafts,
  images,
  setImages,
  setActiveVariationKey,
  setSaving,
  invalidateProductQueries,
  refetchGroupProducts,
  productTags,
  getStatusNumber,
  markClean,
  savedBaseline,
  setSavedBaseline,
  setForm,
  onBarcodeSplit,
}: UseProductSubmitProps) {
  const { toast } = useToast();

  /** Etiquetas são do PRODUTO: uma sincronização por variação. */
  async function persistProductTags(productId: number, tagIds: number[]) {
    const currentTagAssociations = productTags.filter((item) => item.productId === productId);
    await syncProductTags({
      productId,
      currentAssociations: currentTagAssociations,
      nextTagIds: tagIds,
    });
  }

  /**
   * A galeria é do GRUPO: UMA sincronização por salvamento, não uma por
   * variação.
   *
   * Sobe primeiro os arquivos que ainda não estão no catálogo (a imagem vive
   * fora de qualquer transação de banco) e só então grava a lista final, na
   * ordem da tela — a primeira é a capa.
   */
  async function persistGroupImages(productGroupId: number, sourceImages: LocalImage[]) {
    const normalizedImages: LocalImage[] = [];
    for (const image of sourceImages) {
      if (image.imageId) {
        normalizedImages.push(image);
        continue;
      }
      if (!image.file) continue;
      const created = await createImageFromFile({
        file: image.file,
        name: image.name,
        type: 3,
      });
      normalizedImages.push({
        ...image,
        imageId: created.id,
        url: buildPublicImageUrl(created.url),
      });
    }

    await syncProductGroupImages({
      productGroupId,
      imageIds: normalizedImages.map((image) => image.imageId as number),
    });

    return normalizedImages;
  }

  /**
   * Grava o cadastro inteiro.
   *
   * Devolve `true` quando gravou e `false` quando o toast de erro já foi
   * exibido — é o que permite ao "Avançar" trocar de aba só depois de o
   * servidor confirmar, em vez de levar o operador para a aba Estoque de um
   * produto que não existe.
   *
   * A tela NÃO fecha depois de salvar, nem em produto simples: desde 05/09/2026
   * o cadastro novo continua aberto para a entrada de estoque ser lançada na
   * sequência, que é o fluxo de quem acabou de receber mercadoria nova. Antes,
   * salvar um produto simples fechava a tela e o operador tinha que procurá-lo
   * na lista para voltar à aba Estoque.
   */
  async function handleSubmit(event?: React.FormEvent): Promise<boolean> {
    event?.preventDefault();

    setSaving(true);
    try {
      if (!form.categoryId || !form.productGroupName.trim()) {
        throw new Error("Preencha categoria e nome do produto pai.");
      }

      let produtos: SaveProductGroupProductPayload[];

      if (!form.hasVariations) {
        if (!productEditor.name.trim() || !productEditor.status) {
          throw new Error("Preencha nome, status e os dados do produto simples.");
        }

        produtos = [
          {
            id: productEditor.id,
            name: productEditor.name,
            description: productEditor.description,
            barcode: productEditor.barcode,
            price: productEditor.price,
            // O preço que ninguém mexeu aqui não é regravado: a entrada, o
            // recebimento ou outro aparelho podem tê-lo mudado (`serverPrice`).
            keepPrice: !isPriceEdited(productEditor),
            minStock: productEditor.minStock,
            ...stockControlPayload(form.stockControl),
            status: getStatusNumber(productEditor.status),
          },
        ];
      } else {
        if (variationDrafts.length < 2) {
          throw new Error("O cadastro com variações deve ter no mínimo duas variações.");
        }

        // Duas variações do mesmo grupo não podem ter a mesma combinação de
        // grades: elas teriam o mesmo nome exibido e ninguém saberia qual vender.
        // O backend recusa também — aqui é o retorno rápido, sem ida à rede.
        //
        // A MARCA pode ficar em branco (22/10/2026, decisão do dono): é como nasce
        // a variação do código novo quando o antigo já tinha vendas. As outras
        // grades continuam obrigatórias, e duas variações em branco caem na
        // checagem de combinação repetida.
        const grades = gradesDasVariacoes(variationDrafts);
        const soMarca = grades.length > 0 && grades.every((grade) => grade.type === GRADE_TYPE.Brand);
        const combinacoes = new Set<string>();
        for (const draft of variationDrafts) {
          const preenchidos = draft.values.filter((value) => value.value.trim());
          if (preenchidos.length === 0 && !soMarca) {
            throw new Error("Toda variação precisa de pelo menos um valor de grade.");
          }
          if (!draft.status) {
            throw new Error("Preencha o status em todas as variações.");
          }

          const chave = chaveDaCombinacao(preenchidos);
          if (combinacoes.has(chave)) {
            throw new Error(
              "Existem variações com a mesma combinação de grades. Remova a duplicidade para continuar.",
            );
          }
          combinacoes.add(chave);
        }

        // O nome gravado é o do GRUPO, igual em todas as variações. O que
        // distingue uma da outra são os valores de grade, e o colchete é
        // montado na leitura — ver `ProductDisplayName` no backend.
        produtos = variationDrafts.map((draft) => ({
          id: draft.id,
          name: form.productGroupName,
          description: draft.description,
          barcode: draft.barcode,
          price: draft.price,
          keepPrice: !isPriceEdited(draft),
          minStock: draft.minStock,
          // O interruptor da tela vale para TODAS as variações; sem mexer nele,
          // nenhuma leva o campo e cada uma mantém o que o relatório decidiu.
          ...stockControlPayload(form.stockControl),
          status: getStatusNumber(draft.status),
          // A marca em branco não vai: a API recusa valor vazio, e sem a linha a
          // variação fica sem marca, que é o que o operador deixou.
          variationValues: draft.values
            .filter((value) => value.value.trim())
            .map((value, index) => ({
              gradeType: value.gradeType,
              value: value.value.trim(),
              displayOrder: index,
            })),
        }));
      }

      // Na edição, "Exibir no site" e galeria só vão quando a pessoa mexeu neles
      // NESTA tela. Omitido, o servidor mantém o interruptor; sem a chamada, a
      // galeria fica como está — a foto que a lupa pôs em outra aba sobrevive.
      const baseline = editingGroupId ? savedBaseline : null;
      const siteMudou = !baseline || form.isPublic !== baseline.showOnSite;
      // A mesma regra para "Controlar estoque por variação" (15/10/2026): aberto
      // com o valor antigo, o editor desfaria o que outra aba ligou.
      const porVariacao = form.stockPerVariation ?? false;
      const porVariacaoMudou = !baseline || porVariacao !== (baseline.stockPerVariation ?? false);
      const galeriaMudou = !baseline || !mesmaGaleria(images, baseline.imageIds);

      // UMA requisição, uma transação: ou o cadastro inteiro grava, ou nada
      // muda. Antes eram N upserts em série — um código de barras duplicado na
      // terceira variação deixava grupo e duas variações salvos, e o toast só
      // dizia "erro ao salvar".
      const escolha = form.stockControl ?? null;
      const saved = await saveProductGroupWithProducts({
        groupId: editingGroupId,
        categoryId: Number(form.categoryId),
        name: form.productGroupName,
        description: form.description,
        hasVariations: form.hasVariations,
        stockPerVariation: form.hasVariations && porVariacaoMudou ? porVariacao : undefined,
        showOnSite: siteMudou ? form.isPublic : undefined,
        notes: form.notes,
        products: produtos,
      });

      if (!editingGroupId) {
        setEditingGroupId(saved.group.id);
      }

      // Etiquetas e imagens continuam como sincronizações à parte: imagem passa
      // por upload (fora de qualquer transação de banco) e uma falha aqui deixa
      // o CATÁLOGO íntegro — só a associação fica para refazer.
      //
      // A galeria é do GRUPO: uma chamada só, fora do laço das variações. Antes
      // era uma por variação, e cada uma com o seu conjunto de fotos.
      const normalizedImages = galeriaMudou ? await persistGroupImages(saved.group.id, images) : images;
      setImages(normalizedImages);

      // O CÓDIGO DE BARRAS volta da resposta, e não do rascunho: quem deixou o
      // campo vazio recebe o código que a sequence do banco emitiu, e quem
      // digitou um número curto recebe o EAN-13 montado em cima dele. Sem
      // copiar de volta, a tela seguia com o rascunho — o botão de imprimir
      // ficava desabilitado no produto recém-criado, e a etiqueta da variação
      // saía com o número digitado em vez do gravado.
      //
      // O PREÇO volta também: o que ninguém mexeu pode ter mudado por fora, e a
      // tela passa a mostrar o que está gravado.
      if (!form.hasVariations) {
        const product = saved.products[0];
        await persistProductTags(product.id, productEditor.tagIds);

        setProductEditor((current) => {
          const salvo = {
            ...withServerPrice(current, product.price),
            id: product.id,
            barcode: product.barcode,
          };
          return escolha ? applyStockControlChoice(salvo, escolha) : salvo;
        });
      } else {
        const nextDrafts: VariationDraft[] = [];
        for (let index = 0; index < variationDrafts.length; index++) {
          const draft = variationDrafts[index];
          // Resposta na MESMA ordem do envio — é o contrato do endpoint.
          const product = saved.products[index];
          await persistProductTags(product.id, draft.tagIds);

          nextDrafts.push({
            ...withServerPrice(escolha ? applyStockControlChoice(draft, escolha) : draft, product.price),
            id: product.id,
            barcode: product.barcode,
            canDelete: product.canDelete,
            key: draft.id ? draft.key : `product-${product.id}`,
          });
        }

        setVariationDrafts(nextDrafts);
        // Por POSIÇÃO, não por nome: o nome é o do grupo em todas as variações,
        // e casar por ele devolvia sempre a primeira — salvar "pulava" a seleção.
        setActiveVariationKey((current) => {
          if (!current) return nextDrafts[0]?.key ?? null;
          const index = variationDrafts.findIndex((draft) => draft.key === current);
          return nextDrafts[index]?.key ?? nextDrafts[0]?.key ?? null;
        });
      }

      await invalidateProductQueries(saved.group.id);
      // O código de um cadastro COM venda foi trocado (22/10/2026): o servidor o
      // manteve neste cadastro, com a marca M1 (M2…), e criou a variação do código
      // novo. A tela recarrega as variações — o produto simples passou a tê-las.
      const separacao = saved.products.find((product) => product.barcodeSplit)?.barcodeSplit;
      if (separacao) {
        await onBarcodeSplit(separacao.newProductId);
      } else if (form.hasVariations) {
        await refetchGroupProducts();
      }

      toast(
        separacao
          ? {
              title: "Código novo virou uma variação",
              description:
                `O código ${separacao.previousBarcode} já tinha vendas e ficou na variação ${separacao.previousBrand}, ` +
                `com o estoque e as vendas dele. O código ${separacao.newBarcode} é uma variação nova, sem marca — ` +
                "dê uma marca a ela nas variações, se quiser.",
              variant: "warning",
            }
          : {
              title: form.hasVariations
                ? "Grupo e variações salvos."
                : editingGroupId
                  ? "Produto atualizado."
                  : "Produto criado.",
            },
      );

      // O novo ponto de partida é o que o servidor tem agora. O interruptor vem
      // da resposta: omitido, ele pode ter sido ligado por outra tela — e a tela
      // passa a mostrá-lo como está.
      const siteGravado =
        typeof saved.group.showOnSite === "boolean" ? saved.group.showOnSite : form.isPublic;
      // O controle salvo passou para os produtos da tela; a escolha volta a
      // "não mexida", para o próximo salvar não reenviá-la.
      if (siteGravado !== form.isPublic || escolha)
        setForm((current) => ({ ...current, isPublic: siteGravado, stockControl: null }));
      const porVariacaoGravado =
        typeof saved.group.stockPerVariation === "boolean" ? saved.group.stockPerVariation : porVariacao;
      if (porVariacaoGravado !== porVariacao)
        setForm((current) => ({ ...current, stockPerVariation: porVariacaoGravado }));
      setSavedBaseline({
        showOnSite: siteGravado,
        stockPerVariation: porVariacaoGravado,
        imageIds: normalizedImages.flatMap((image) => (image.imageId ? [image.imageId] : [])),
      });

      // O que está na tela agora é o que o servidor gravou: a tela continua
      // aberta, mas não pode seguir contando como alterada.
      markClean();
      return true;
    } catch (error) {
      toast({
        title: "Erro ao salvar produto",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { handleSubmit };
}
