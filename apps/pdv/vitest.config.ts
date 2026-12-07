import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { createCoverageOptions } from "../../vitest.shared.mts";

const workspaceRoot = path.resolve(import.meta.dirname, "../..");

/**
 * Configuração de testes do PDV. Fica separada do vite.config.ts porque os
 * testes não precisam do Tailwind nem do proxy do servidor de desenvolvimento.
 *
 * O React é apontado explicitamente para a cópia da raiz do workspace: o app
 * tem um node_modules próprio e duas cópias de React em memória quebram os
 * hooks dentro do @testing-library.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      react: path.resolve(workspaceRoot, "node_modules/react"),
      "react-dom": path.resolve(workspaceRoot, "node_modules/react-dom"),
    },
    dedupe: ["react", "react-dom"],
  },
  /**
   * Velocidade (07/12/2026): `pool: "vmForks"` e o ambiente pela extensão do
   * arquivo — `.test.tsx` no jsdom, `.test.ts` no Node, a exceção declarada na
   * primeira linha com `// @vitest-environment jsdom`. É a mesma configuração do
   * admin, e o porquê de cada escolha (o que muda no isolamento, o `window` da VM,
   * o limite de memória, como voltar atrás) está no bloco `test` de
   * `apps/admin/vite.config.ts`.
   */
  test: {
    globals: true,
    pool: "vmForks",
    vmMemoryLimit: "1.5GB",
    projects: [
      { extends: true, test: { name: "dom", environment: "jsdom", include: ["src/**/*.test.tsx"] } },
      { extends: true, test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] } },
    ],
    /**
     * `main.tsx` e `sw-register.ts` ficam de fora: são o `createRoot` e o
     * registro do service worker, código que só existe para pendurar o app no
     * navegador. Não há o que asseverar neles, e mantê-los na conta empurraria o
     * número para baixo sem apontar um teste que valesse a pena escrever.
     */
    coverage: createCoverageOptions("pdv", ["src/main.tsx", "src/sw-register.ts"]),
  },
});
