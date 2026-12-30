import {
  apiDelete,
  apiGetBlob,
  apiGetOrThrow,
  apiPost,
  ApiError,
  apiPut,
  buildUrl,
  createLog,
  fetchAllPages,
  type ImageDto,
  type ProductGroupImageDto,
} from "@workspace/api-client-react";
import { getPaged } from "./core";

export async function getAllImages(params?: { search?: string }) {
  return fetchAllPages<ImageDto>("/Images", params);
}

/** Todas as associações de foto de GRUPO — a montagem do catálogo do admin junta tudo em memória. */
export async function getAllProductGroupImages() {
  return fetchAllPages<ProductGroupImageDto>("/ProductGroupImages");
}

/**
 * Uma página do catálogo de imagens.
 *
 * O parâmetro chama `limit` aqui e vira `size` no query string porque essa é a
 * fronteira: **`size` é o nome do backend, `limit` é o nome do front**, e é a
 * mesma tradução que os hooks do `packages/api-client` fazem
 * (`useGetFixedCosts`, `useGetSales`...). Trocar `limit` por `size` na
 * assinatura pareceria mais simples e faria o admin voltar a ter dois nomes
 * para a mesma coisa no seu próprio código.
 *
 * O endpoint aceita apenas `search`, `page` e `size` — **não** filtra por tipo.
 * Quem precisa desse filtro carrega o catálogo inteiro e recorta no cliente;
 * ver `features/images/README.md`.
 */
export async function getImagesPage(params?: { search?: string; page?: number; limit?: number }) {
  return getPaged<ImageDto>("/Images", {
    search: params?.search,
    page: params?.page ?? 1,
    size: params?.limit ?? 20,
  });
}

export async function createImageFromFile(payload: { file: File; name: string; type: number }) {
  const formData = new FormData();
  formData.append("File", payload.file);
  formData.append("Name", payload.name);
  formData.append("Type", String(payload.type));

  const result = await apiPost<ImageDto>("/Images", formData);
  return result.data as ImageDto;
}

export async function updateImageRecord(payload: {
  id: number;
  name: string;
  type: number;
  file?: File | null;
}) {
  const formData = new FormData();
  formData.append("Id", String(payload.id));
  formData.append("Name", payload.name);
  formData.append("Type", String(payload.type));
  if (payload.file) {
    formData.append("File", payload.file);
  }

  const result = await apiPut<ImageDto>("/Images", formData);
  return result.data as ImageDto;
}

export async function deleteImage(id: number) {
  return apiDelete<null>(`/Images/${id}`);
}

export interface ImageSearchResult {
  imageUrl: string;
  thumbnailUrl: string;
  title: string;
}

/**
 * Busca imagens relacionadas a um termo na internet.
 */
export async function searchInternetImages(query: string, limit: number = 15): Promise<ImageSearchResult[]> {
  const result = await apiGetOrThrow<ImageSearchResult[]>("/Images/search-internet", { q: query, limit });
  return result || [];
}

/**
 * Busca a imagem oficial de um produto pelo código de barras via Open Facts.
 *
 * Usa o novo endpoint `/Images/barcode-search` do backend que consulta
 * Open Food Facts, Open Beauty Facts e Open Products Facts.
 * Retorna null se o código não for encontrado em nenhuma base.
 */
export async function searchByBarcode(barcode: string): Promise<ImageSearchResult | null> {
  if (!barcode?.trim()) return null;
  try {
    const result = await apiGetOrThrow<ImageSearchResult>("/Images/barcode-search", { barcode });
    return result ?? null;
  } catch {
    return null;
  }
}

/**
 * Cria a URL de proxy para fazer download de uma imagem externa.
 */
export function buildImageProxyUrl(url: string): string {
  return buildUrl("/Images/proxy", { url });
}

/** Tipo "Alerta" no enum LogType do backend. */
const LOG_TYPE_ALERT = 2;

/**
 * Registra em Logs a falha que a API não viu.
 *
 * A recusa do proxy e o erro dentro da API já viram linha lá, com o motivo. Do
 * gateway para cá (502, 503, 504) e a queda de rede não deixavam rastro nenhum.
 */
function reportUnseenDownloadFailure(url: string, error: unknown) {
  if (error instanceof ApiError && error.status < 502) return;

  createLog({
    type: LOG_TYPE_ALERT,
    origin: "admin: baixar imagem da web",
    message: "A imagem da web não chegou ao navegador.",
    details: JSON.stringify({ url, error: String(error) }),
    // Sem rede o próprio registro falha; o erro que interessa segue para a tela.
  }).catch(() => {});
}

/** O proxy só busca `https`, então o endereço `http` é pedido como `https`. */
async function fetchThroughProxy(webImageUrl: string): Promise<Blob> {
  const url = webImageUrl.replace(/^http:\/\//i, "https://");
  try {
    const { blob } = await apiGetBlob("/Images/proxy", "imagem.jpg", { params: { url } });
    return blob;
  } catch (error) {
    reportUnseenDownloadFailure(url, error);
    throw error;
  }
}

export type DownloadWebImageOptions = {
  /** Miniatura da busca: entra quando a foto original não baixa. */
  thumbnailUrl?: string;
  /** Chamado quando o arquivo devolvido é a miniatura, para a tela avisar. */
  onThumbnailUsed?: () => void;
};

/**
 * Baixa uma imagem da web pelo proxy do backend e a devolve como `File`.
 *
 * O proxy existe porque a imagem vem de domínio de terceiro e o navegador
 * bloquearia a leitura por CORS. Passa por `apiGetBlob` para o 401 cair no
 * tratamento central — os dois pontos que faziam isso montavam o header
 * `Authorization` na mão e ficavam de fora dele.
 *
 * Parte dos sites de origem recusa o servidor (403), e nenhum cabeçalho muda
 * isso (medido em 30/12/2026: 21 de 181 fotos da busca). A miniatura vem do
 * próprio buscador, então baixa quando a original não baixa — é menor (cerca de
 * 474 px), mas era ela que se copiava à mão.
 *
 * @param webImageUrl URL pública da imagem escolhida na busca.
 * @param baseName Nome do produto, usado para batizar o arquivo.
 */
export async function downloadWebImageAsFile(
  webImageUrl: string,
  baseName: string,
  { thumbnailUrl, onThumbnailUsed }: DownloadWebImageOptions = {},
): Promise<File> {
  let blob: Blob;
  try {
    blob = await fetchThroughProxy(webImageUrl);
  } catch (error) {
    const sessionExpired = error instanceof ApiError && error.status === 401;
    if (sessionExpired || !thumbnailUrl || thumbnailUrl === webImageUrl) throw error;

    // Falhando também a miniatura, o erro que vale é o da foto escolhida.
    blob = await fetchThroughProxy(thumbnailUrl).catch(() => {
      throw error;
    });
    onThumbnailUsed?.();
  }

  const cleanName = baseName.toLowerCase().replace(/[^a-z0-9]/g, "_") || "produto";

  return new File([blob], `${cleanName}.jpg`, { type: blob.type });
}
