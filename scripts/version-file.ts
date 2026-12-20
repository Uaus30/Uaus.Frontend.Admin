import type { Plugin } from "vite";
import type { BuildInfo } from "./build-version.ts";

/**
 * Publica `version.json` na raiz do build, com a identidade dele.
 *
 * É o que a aba aberta consulta para descobrir que saiu versão nova (19/12/2026).
 * Não serve o `index.html`: ele não diz de que build é, e comparar o HTML inteiro
 * acusaria versão nova por qualquer detalhe. O arquivo estático ganha do rewrite
 * `/(.*)` do `vercel.json`, que não precisou mudar.
 */
export function versionFile(buildInfo: BuildInfo): Plugin {
  return {
    name: "uaus:version-file",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version: buildInfo.version, build: buildInfo.buildId }),
      });
    },
  };
}
