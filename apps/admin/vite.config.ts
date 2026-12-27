import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { createCoverageOptions } from "../../vitest.shared.mts";
import { getBuildInfo } from "../../scripts/build-version.ts";
import { versionFile } from "../../scripts/version-file.ts";

const buildInfo = getBuildInfo();

/**
 * Pacotes que só a tela do catálogo de divulgação usa — ver `manualChunks`.
 *
 * É o satori 0.32, o resvg e TUDO o que só eles puxam (conferido no
 * package-lock em 03/10/2026). Ficam de fora, de propósito, `base64-js` e
 * `pako`: outras bibliotecas também dependem deles, e forçá-los para cá faria
 * o código de entrada importar este chunk inteiro no primeiro paint.
 */
const CATALOG_RENDERER_PACKAGES = [
  "satori",
  "@resvg/resvg-wasm",
  "yoga-layout",
  "@shuding/opentype.js",
  "camelize",
  "color-name",
  "css-background-parser",
  "css-box-shadow",
  "css-color-keywords",
  "css-gradient-parser",
  "css-to-react-native",
  "emoji-regex-xs",
  "escape-html",
  "fflate",
  "hex-rgb",
  "linebreak",
  "parse-css-color",
  "postcss-value-parser",
  "string.prototype.codepointat",
  "tiny-inflate",
  "unicode-trie",
];

/**
 * O editor de texto formatado do quadro de tarefas e tudo o que só ele puxa
 * (conferido no package-lock em 05/10/2026: os 48 pacotes que a instalação
 * acrescentou). Prefixos: `@tiptap/` e `prosemirror-` cobrem as famílias.
 */
const EDITOR_PACKAGES = [
  "@tiptap/",
  "prosemirror-",
  "linkifyjs/",
  "orderedmap/",
  "rope-sequence/",
  "w3c-keyname/",
];

export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(buildInfo.version),
    "import.meta.env.VITE_BUILD_TIME": JSON.stringify(buildInfo.buildTime),
    "import.meta.env.VITE_COMMIT_HASH": JSON.stringify(buildInfo.commitHash),
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(buildInfo.buildId),
  },
  plugins: [
    react({
      // O molde do catálogo de divulgação é JSX, mas quem o desenha é o satori,
      // dentro de um worker — o React nunca o monta na página. O Fast Refresh
      // que este plugin injeta em todo `.tsx` usa `window`, que não existe no
      // worker: em desenvolvimento o worker morria ao carregar ("window is not
      // defined") e o desenho caía, calado, para a thread principal. Fora do
      // plugin, o JSX destes arquivos é convertido pelo próprio Vite.
      exclude: [/\/node_modules\//, /features\/marketing-catalog\/template\//],
    }),
    tailwindcss(),
    versionFile(buildInfo),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  /**
   * O worker do catálogo de divulgação (`render.worker.ts`) carrega o satori e
   * o resvg por `import()` dinâmico, e o formato padrão dos workers (iife) não
   * aceita divisão de código — o build falharia.
   */
  worker: { format: "es" },
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        /**
         * Separa as bibliotecas do código do app.
         *
         * As 27 rotas já são `lazy`, então cada tela vem sob demanda. O que
         * sobrava eager era o chunk `index` com 268 KB — React, React Query e
         * Radix misturados ao código que muda todo dia. Com isso, qualquer
         * deploy invalidava o pacote inteiro no navegador de quem já tinha o
         * app carregado.
         *
         * O agrupamento é por FREQUÊNCIA DE MUDANÇA, não por tamanho: o
         * framework muda em major, o kit de UI muda quando alguém atualiza o
         * shadcn, e o código da loja muda toda semana.
         *
         * `recharts`, `react-datepicker` e `exceljs` ganham chunk próprio
         * porque são pesados e usados por poucas telas — deixá-los no vendor
         * comum faria quem só abre a tela de clientes baixar o motor de
         * gráficos e o gerador de planilha.
         */
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          // Packages do monorepo entram por symlink em node_modules, mas são
          // código nosso e mudam com o app.
          if (id.includes("@workspace")) return undefined;

          if (id.includes("recharts") || id.includes("d3-")) return "vendor-charts";
          if (id.includes("react-datepicker") || id.includes("react-day-picker")) return "vendor-datas";
          if (id.includes("date-fns")) return "vendor-datas";
          if (id.includes("react-dom") || /node_modules\/react\//.test(id)) return "vendor-react";
          if (id.includes("@tanstack")) return "vendor-query";
          if (id.includes("@radix-ui")) return "vendor-radix";
          if (id.includes("framer-motion")) return "vendor-motion";
          if (id.includes("jsbarcode") || id.includes("react-barcode")) return "vendor-barcode";
          // O ExcelJS serve UM botão (exportar o relatório de estoque baixo) e
          // pesa quase um megabyte. Ele já entra por `import()` dinâmico, mas
          // sem esta regra o `manualChunks` o puxaria para o vendor comum — que
          // é baixado no primeiro paint, por todo mundo, sempre.
          if (id.includes("exceljs")) return "vendor-xlsx";
          // O renderizador do catálogo de divulgação (satori + resvg) é o mesmo
          // caso do ExcelJS: serve UMA tela e pesa mais que o resto do vendor
          // junto. Sem nome próprio, ele e as dependências dele cairiam no
          // vendor comum, baixado por todo mundo no primeiro paint. A lista são
          // as dependências do satori 0.32 — atualizou a versão, confira o
          // tamanho do chunk `vendor` no build.
          // `?url` (o .wasm do resvg, as fontes) é só o ENDEREÇO do arquivo: fica
          // no chunk da própria tela. Dentro do `vendor-catalogo`, a tela teria
          // de importá-lo de forma estática só para saber um caminho, e o
          // `import()` dinâmico do renderizador deixaria de adiar o download.
          // O editor de texto formatado (Tiptap + ProseMirror) serve o quadro de
          // tarefas, rota lazy. Sem nome próprio caía no vendor comum: +~100 KB
          // gzip no primeiro paint de toda tela (medido no build de 05/10/2026).
          // A lista são os pacotes que entraram com ele; os que ele divide com
          // outros (use-sync-external-store, fast-deep-equal) ficam no vendor.
          if (EDITOR_PACKAGES.some((name) => id.includes(`node_modules/${name}`))) return "vendor-editor";
          if (id.includes("node_modules/@fontsource/") && id.includes("?url")) return undefined;
          if (CATALOG_RENDERER_PACKAGES.some((name) => id.includes(`node_modules/${name}/`))) {
            return id.includes("?url") ? undefined : "vendor-catalogo";
          }

          return "vendor";
        },
      },
    },
  },
  server: {
    // Sem `host`: o servidor de desenvolvimento só atende este computador. Até
    // 26/12/2026 ele abria para a rede toda (`0.0.0.0`, com qualquer `Host`), e quem
    // estivesse no mesmo Wi-Fi alcançava uma falha crítica do Vite. Para abrir no
    // celular, peça na hora: `npm run dev --workspace=@workspace/admin -- --host`.
    port: Number(process.env.PORT ?? 5173),
    proxy: {
      "/api": {
        // O padrão é o IIS Express. A variável existe para apontar o dev server
        // para uma API subida por `dotnet run`, que escuta em outra porta.
        target: process.env.API_PROXY_TARGET ?? "https://localhost:44398",
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    port: Number(process.env.PORT ?? 4173),
  },
  /**
   * O admin não tem `vitest.config.ts` próprio: o Vitest cai neste arquivo, e é
   * por isso que a configuração de teste mora junto da de build.
   *
   * `main.tsx` fica fora da cobertura porque é só o `createRoot` que pendura o
   * App no DOM — não há nada ali para asseverar, e mantê-lo na conta só
   * empurraria o número para baixo sem apontar teste nenhum que valesse a pena
   * escrever. `src/services/` continua DENTRO: está congelado, mas roda em
   * produção, e o relatório existe justamente para mostrar quanto código vivo
   * ninguém cobre.
   *
   * **Velocidade (07/12/2026).** O custo da suíte é fixo POR ARQUIVO, não por
   * teste: medido em 07/12/2026, os 293 arquivos somavam ~755 s de import e
   * ~674 s montando o jsdom contra ~112 s rodando teste, e o admin levava ~95 s
   * de parede. Duas escolhas atacam esse custo; a medição de cada uma está em
   * `Uaus.Docs/historico/2026-12-07-tempo-da-suite-do-front.md`.
   *
   * 1. `pool: "vmForks"` — cada arquivo roda num contexto de VM novo dentro de
   *    um processo reaproveitado, em vez de um processo novo por arquivo: o jsdom
   *    e o Node já carregados servem ao arquivo seguinte. O ISOLAMENTO POR
   *    ARQUIVO CONTINUA — contexto novo é grafo de módulos novo, e `vi.mock` e
   *    estado de módulo não vazam (por isso o `isolate: false` ficou de fora).
   *    O que passa a ser dividido entre os arquivos de um mesmo processo é o
   *    `process`: teste que troca `process.env` devolve o valor no `afterEach`
   *    — o `TZ` com `delete` quando não havia (atribuir `undefined` grava o
   *    texto "undefined" e põe o resto do processo em UTC), o `vi.stubEnv` com
   *    `vi.unstubAllEnvs()`. O `unstubEnvs: true` daqui não bastaria: ele limpa
   *    ANTES de cada teste, e o que o último teste deixa chega ao arquivo
   *    seguinte. Modelo do `TZ`: `packages/core/src/format.test.ts`. Outra
   *    diferença: no jsdom da VM o
   *    `window` É o contexto, e `window.location` não aceita `defineProperty` —
   *    teste que precisa de outro endereço troca o `window` inteiro com
   *    `vi.stubGlobal` num arquivo `.test.ts` (modelo:
   *    `src/services/__tests__/api-request-401.contract.test.ts`). Se o pool
   *    der problema, voltar é apagar as linhas `pool` e `vmMemoryLimit`: o
   *    padrão é `forks`.
   *
   *    `vmMemoryLimit: "1.5GB"` — a memória do processo cresce de arquivo em
   *    arquivo, e o Vitest troca o processo quando ela passa do limite. O
   *    limite padrão é a RAM dividida pelos workers: no CI (16 GB, 3 workers)
   *    daria ~5,3 GB, acima do teto do próprio Node (~4 GB), e o processo
   *    estouraria antes de ser trocado. Medido em 07/12/2026 com 3 workers: o
   *    pico ia a 2,1 GB e ficou em 1,46 GB, no mesmo tempo (68 s).
   * 2. **O ambiente segue a extensão do arquivo:** `.test.tsx` roda no jsdom,
   *    `.test.ts` no Node — a maioria dos `.test.ts` é regra pura e pagava o
   *    jsdom à toa. A exceção se declara na primeira linha do arquivo:
   *    `// @vitest-environment jsdom` no `.test.ts` que precisa de DOM
   *    (`renderHook`, `localStorage`, `document`…), `// @vitest-environment node`
   *    no `.test.tsx` que não monta nada (os moldes do catálogo de divulgação).
   *    Errar não passa calado: teste de DOM no Node quebra na hora, com
   *    "document is not defined" ou "window is not defined". Foram dois
   *    `projects`, e não o comentário `node` em cada `.test.ts` puro, porque
   *    assim o padrão é o barato e é a exceção que avisa; com o comentário, todo
   *    `.test.ts` novo voltaria ao jsdom sem ninguém notar. `extends: true` faz
   *    os dois herdarem o resto deste arquivo (plugins, alias, `globals`, pool);
   *    a cobertura é uma só, a desta raiz.
   */
  test: {
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
    pool: "vmForks",
    vmMemoryLimit: "1.5GB",
    coverage: createCoverageOptions("admin", ["src/main.tsx"]),
    projects: [
      { extends: true, test: { name: "dom", environment: "jsdom", include: ["src/**/*.test.tsx"] } },
      { extends: true, test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] } },
    ],
  },
});
