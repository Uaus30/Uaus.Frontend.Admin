import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createImageFromFile,
  updateImageRecord,
  downloadWebImageAsFile,
  buildImageProxyUrl,
  searchInternetImages,
} from "../images.service";
import { ApiError, apiPost, apiPut, apiGetBlob, apiGetOrThrow, createLog } from "@workspace/api-client-react";

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  apiPost: vi.fn(() => Promise.resolve({ data: { id: 1, name: "test" } })),
  apiPut: vi.fn(() => Promise.resolve({ data: { id: 1, name: "updated" } })),
  apiGetBlob: vi.fn(() =>
    Promise.resolve({
      blob: new Blob(["fake-image-bytes"], { type: "image/jpeg" }),
      fileName: "imagem.jpg",
    }),
  ),
  apiGetOrThrow: vi.fn(() => Promise.resolve([])),
  fetchAllPages: vi.fn(),
  apiDelete: vi.fn(),
  createLog: vi.fn(() => Promise.resolve()),
}));

describe("Images Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create image from file using FormData", async () => {
    const fakeFile = new File(["dummy content"], "test.png", { type: "image/png" });
    const payload = {
      file: fakeFile,
      name: "Test Image",
      type: 1,
    };

    const result = await createImageFromFile(payload);

    expect(apiPost).toHaveBeenCalledWith("/Images", expect.any(FormData));
    expect(result).toEqual({ id: 1, name: "test" });

    const calledFormData = vi.mocked(apiPost).mock.calls[0][1] as FormData;
    expect(calledFormData.get("File")).toBe(fakeFile);
    expect(calledFormData.get("Name")).toBe("Test Image");
    expect(calledFormData.get("Type")).toBe("1");
  });

  it("should update image record using FormData with file", async () => {
    const fakeFile = new File(["updated content"], "updated.png", { type: "image/png" });
    const payload = {
      id: 10,
      name: "Updated Image",
      type: 2,
      file: fakeFile,
    };

    const result = await updateImageRecord(payload);

    expect(apiPut).toHaveBeenCalledWith("/Images", expect.any(FormData));
    expect(result).toEqual({ id: 1, name: "updated" });

    const calledFormData = vi.mocked(apiPut).mock.calls[0][1] as FormData;
    expect(calledFormData.get("Id")).toBe("10");
    expect(calledFormData.get("Name")).toBe("Updated Image");
    expect(calledFormData.get("Type")).toBe("2");
    expect(calledFormData.get("File")).toBe(fakeFile);
  });

  it("should update image record using FormData without file", async () => {
    const payload = {
      id: 10,
      name: "Updated Image Name Only",
      type: 2,
      file: null,
    };

    await updateImageRecord(payload);

    expect(apiPut).toHaveBeenCalledWith("/Images", expect.any(FormData));

    const calledFormData = vi.mocked(apiPut).mock.calls[0][1] as FormData;
    expect(calledFormData.get("Id")).toBe("10");
    expect(calledFormData.get("Name")).toBe("Updated Image Name Only");
    expect(calledFormData.get("Type")).toBe("2");
    expect(calledFormData.get("File")).toBeNull();
  });

  it("baixa imagem da web passando o endpoint /Images/proxy com a url nos parâmetros", async () => {
    const file = await downloadWebImageAsFile(
      "https://down-br.img.susercontent.com/file/br-11134207-7r98o-lwta6dbptf3z2c",
      "MINI LIXA DE UNHA ROSA 8CM",
    );

    expect(apiGetBlob).toHaveBeenCalledWith("/Images/proxy", "imagem.jpg", {
      params: { url: "https://down-br.img.susercontent.com/file/br-11134207-7r98o-lwta6dbptf3z2c" },
    });
    expect(file).toBeInstanceOf(File);
    expect(file.name).toBe("mini_lixa_de_unha_rosa_8cm.jpg");
    expect(file.type).toBe("image/jpeg");
  });

  it.each([
    ["http://example.com/foto.png?w=1", "https://example.com/foto.png?w=1"],
    ["HTTP://example.com/foto.png", "https://example.com/foto.png"],
    ["https://example.com/?de=http://outro.com", "https://example.com/?de=http://outro.com"],
  ])("pede %s ao proxy como %s, que só busca https", async (informado, pedido) => {
    await downloadWebImageAsFile(informado, "caneca");

    expect(apiGetBlob).toHaveBeenLastCalledWith("/Images/proxy", "imagem.jpg", { params: { url: pedido } });
  });

  describe("quando a foto original não baixa", () => {
    const original = "https://loja.example.com/foto.jpg";
    const thumbnailUrl = "https://ts1.mm.bing.net/th?id=OIP.abc&pid=15.1";
    const refusal = (status: number) => new ApiError(`recusa ${status}`, status, null);

    it.each([400, 500, 502])("com %s, devolve a miniatura e avisa", async (status) => {
      vi.mocked(apiGetBlob).mockRejectedValueOnce(refusal(status));
      const onThumbnailUsed = vi.fn();

      const file = await downloadWebImageAsFile(original, "caneca", { thumbnailUrl, onThumbnailUsed });

      expect(file.name).toBe("caneca.jpg");
      expect(apiGetBlob).toHaveBeenLastCalledWith("/Images/proxy", "imagem.jpg", {
        params: { url: thumbnailUrl },
      });
      expect(onThumbnailUsed).toHaveBeenCalledTimes(1);
    });

    it("não avisa nem pede a miniatura quando a original baixa", async () => {
      const onThumbnailUsed = vi.fn();

      await downloadWebImageAsFile(original, "caneca", { thumbnailUrl, onThumbnailUsed });

      expect(apiGetBlob).toHaveBeenCalledTimes(1);
      expect(onThumbnailUsed).not.toHaveBeenCalled();
    });

    it("se a miniatura também falha, o erro que sobe é o da original", async () => {
      const first = refusal(400);
      vi.mocked(apiGetBlob).mockRejectedValueOnce(first).mockRejectedValueOnce(refusal(404));
      const onThumbnailUsed = vi.fn();

      await expect(
        downloadWebImageAsFile(original, "caneca", { thumbnailUrl, onThumbnailUsed }),
      ).rejects.toBe(first);
      expect(onThumbnailUsed).not.toHaveBeenCalled();
    });

    it.each([
      ["sem miniatura", 400, undefined],
      ["com a miniatura igual à original", 400, original],
      ["com a sessão vencida", 401, thumbnailUrl],
    ])("não tenta de novo %s", async (_, status, thumbnail) => {
      vi.mocked(apiGetBlob).mockRejectedValueOnce(refusal(status));

      await expect(
        downloadWebImageAsFile(original, "caneca", { thumbnailUrl: thumbnail }),
      ).rejects.toMatchObject({ status });
      expect(apiGetBlob).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["do gateway", refusal(504)],
      ["de rede", new TypeError("Failed to fetch")],
    ])("registra em Logs a falha %s, que a API não viu", async (_, failure) => {
      vi.mocked(apiGetBlob).mockRejectedValueOnce(failure);
      vi.mocked(createLog).mockRejectedValueOnce(new Error("sem rede"));

      await expect(downloadWebImageAsFile(original, "caneca")).rejects.toBe(failure);

      expect(createLog).toHaveBeenCalledWith(
        expect.objectContaining({ type: 2, details: expect.stringContaining(original) }),
      );
    });

    it.each([400, 401, 500])("não registra o %s, que a própria API já viu", async (status) => {
      vi.mocked(apiGetBlob).mockRejectedValueOnce(refusal(status));

      await expect(downloadWebImageAsFile(original, "caneca")).rejects.toMatchObject({ status });
      expect(createLog).not.toHaveBeenCalled();
    });
  });

  it("monta a URL de proxy usando buildUrl apontando para /Images/proxy", () => {
    const proxyUrl = buildImageProxyUrl("https://example.com/foto.png");
    expect(proxyUrl).toContain("/Images/proxy");
    expect(proxyUrl).toContain(`url=${encodeURIComponent("https://example.com/foto.png")}`);
  });

  it("busca imagens na internet chamando /Images/search-internet", async () => {
    vi.mocked(apiGetOrThrow).mockResolvedValueOnce([
      {
        imageUrl: "https://example.com/img1.jpg",
        thumbnailUrl: "https://example.com/thumb1.jpg",
        title: "Img 1",
      },
    ]);

    const results = await searchInternetImages("lixa de unha", 6);

    expect(apiGetOrThrow).toHaveBeenCalledWith("/Images/search-internet", { q: "lixa de unha", limit: 6 });
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe("Img 1");
  });
});
