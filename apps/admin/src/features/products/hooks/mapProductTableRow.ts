import type { ProductTableRowDto } from "@workspace/api-client-react";

import type { ProductTableRow } from "../types";

/**
 * Traduz a linha que o servidor devolve (`GET /Products/table`) para a linha que
 * a tela usa.
 *
 * É uma tradução, não uma montagem: todo campo daqui já veio pronto do servidor.
 * A função existe só para dar nome de tela ao que o backend nomeia por domínio —
 * `productGroupName` vira `name` porque é o nome que a tabela exibe, e o nome do
 * produto vai para `productName`, que é o que a edição inline devolve no PUT.
 *
 * Sem essa separação a edição rápida de preço renomearia o produto para o nome do
 * grupo, com registro no histórico. Já aconteceu.
 */
export function mapProductTableRow(row: ProductTableRowDto): ProductTableRow {
  return {
    id: row.productId,
    productGroupId: row.productGroupId,
    name: row.productGroupName,
    productName: row.productName,
    description: row.productDescription ?? null,
    barcode: row.barcode,
    price: row.price,
    costPrice: row.costPrice,
    stock: row.stock,
    minStock: row.minStock,
    status: row.status,
    // Ausentes num backend anterior a 04/10/2026: nada é destacado, em vez de
    // tudo ficar vermelho como na regra antiga.
    atMinimumStock: row.atMinimumStock ?? false,
    needsRestock: row.needsRestock ?? false,
    purchaseInTransit: row.purchaseInTransit ?? false,
    // Ausente num backend anterior a 04/11/2026: o menu não oferece a reposição.
    isRecentRestock: row.isRecentRestock ?? false,
    // Ausente quando o produto não está em dia na conferência — e num backend
    // anterior a 10/12/2026: nenhuma linha ganha a marca verde.
    stockCountedAt: row.stockCountedAt,
    variationCount: row.variationCount,
    variations: (row.variations ?? []).map((variation) => ({
      id: variation.id,
      name: variation.name,
      price: variation.price,
      stock: variation.stock,
      status: variation.status,
      atMinimumStock: variation.atMinimumStock ?? false,
      needsRestock: variation.needsRestock ?? false,
      purchaseInTransit: variation.purchaseInTransit ?? false,
    })),
    productGroup: {
      id: row.productGroupId,
      name: row.productGroupName,
      description: row.productGroupDescription ?? null,
      hasVariations: row.hasVariations,
      stockPerVariation: row.stockPerVariation,
      showOnSite: row.showOnSite,
      notes: row.productGroupNotes ?? null,
    },
    category: { id: row.categoryId, name: row.categoryName },
    department: { id: row.departmentId, name: row.departmentName },
    tags: (row.tags ?? []).map((tag) => ({ id: tag.id, name: tag.name, color: tag.color })),
    images: (row.images ?? []).map((image) => ({
      associationId: image.associationId,
      createdAt: image.createdAt,
      updatedAt: image.updatedAt ?? null,
      imageId: image.imageId,
      displayOrder: image.displayOrder,
      image: {
        id: image.imageId,
        name: image.name,
        url: image.url,
      },
    })),
  };
}
