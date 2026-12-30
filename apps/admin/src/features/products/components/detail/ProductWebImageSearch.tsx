import React from "react";
import { useToast } from "@workspace/ui";
import { downloadWebImageAsFile } from "@/services/images.service";
import { optimizeImage } from "@/lib/imageOptimizer";
import { THUMBNAIL_USED_MESSAGE } from "@/lib/product-images";
import type { useProductEditor } from "../../hooks/useProductEditor";
import { ProductImageSearchModal } from "../ProductImageSearchModal";

type ProductWebImageSearchProps = {
  editor: ReturnType<typeof useProductEditor>;
  open: boolean;
  onOpenChange: React.Dispatch<React.SetStateAction<boolean>>;
};

/**
 * Busca de imagem na web ligada à galeria do produto em edição.
 *
 * A escolhida entra como imagem LOCAL da galeria, e não como associação já
 * gravada: enquanto o produto não é salvo não existe id para associar, e a foto
 * precisa poder ser reordenada e removida antes disso.
 *
 * O download passa pelo `services/images` porque a imagem vem de outro domínio
 * e a requisição precisa do proxy autenticado — buscar direto do navegador
 * esbarra em CORS, e o tratamento do 401 fica num lugar só.
 */
export function ProductWebImageSearch({ editor, open, onOpenChange }: ProductWebImageSearchProps) {
  const { toast } = useToast();
  // `setGalleryImages`, e não `setImages`: a imagem escolhida vai para o mesmo
  // alvo da galeria da tela — a variação ativa em grupo com variações. Com
  // `setImages` ela caía no estado do produto simples, que o `handleSubmit` do
  // grupo com variações nem olha, e sumia no recarregamento.
  const { form, productEditor, setGalleryImages } = editor;

  async function handleSelectImage(imageUrl: string, thumbnailUrl: string) {
    let usedThumbnail = false;
    const file = await downloadWebImageAsFile(imageUrl, form.productGroupName || "produto", {
      thumbnailUrl,
      onThumbnailUsed: () => (usedThumbnail = true),
    });
    const optimized = await optimizeImage(file);

    if (optimized.optimized) {
      toast({
        title: "Imagem otimizada",
        description: `${(optimized.originalSize / 1024 / 1024).toFixed(2)}MB reduzido para ${(optimized.optimizedSize / 1024).toFixed(0)}KB (economizou ${Math.round((1 - optimized.optimizedSize / optimized.originalSize) * 100)}%)`,
      });
    }

    setGalleryImages((current) => [
      ...current,
      {
        name: optimized.file.name.replace(/\.[^/.]+$/, ""),
        url: URL.createObjectURL(optimized.file),
        file: optimized.file,
      },
    ]);

    // Por último: a tela mostra um aviso por vez, e este é o que importa.
    if (usedThumbnail) toast(THUMBNAIL_USED_MESSAGE);
  }

  return (
    <ProductImageSearchModal
      productName={form.productGroupName}
      barcode={productEditor.barcode}
      isOpen={open}
      onOpenChange={onOpenChange}
      onSelectImage={handleSelectImage}
    />
  );
}
