import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** A raiz do Vitest é `apps/admin` ou a do monorepo, conforme quem roda (ver `mobile-input-font.test.ts`). */
const SRC = [resolve(process.cwd(), "src/features"), resolve(process.cwd(), "apps/admin/src/features")]
  .find(existsSync)!
  .replace(/features$/, "");

/** Listagem que mora DENTRO de uma tela, e recomeça com ela. */
const INNER_LISTS = ["features/stock-entries/hooks/useProductStockEntries.ts"];

/**
 * Tela com `useState` na página compila, passa nos testes e funciona — e volta à
 * página 1, sem filtro, para quem abre um item e toca no voltar. Foi a queixa do dono
 * em 23/12/2026, e só aparece no celular dele.
 */
describe("a página da listagem sobrevive ao voltar", () => {
  const files = ["features", "pages"]
    .flatMap((folder) =>
      readdirSync(join(SRC, folder), { recursive: true, encoding: "utf8" }).map((file) =>
        join(SRC, folder, file),
      ),
    )
    .filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"))
    .map((file) => ({
      name: relative(SRC, file).replaceAll("\\", "/"),
      code: readFileSync(file, "utf8"),
    }));

  it("toda tela guarda a página com useScreenState ou useScreenPage", () => {
    const withUseState = files.filter(({ code }) => /\[page, \w+\] = (React\.)?useState\b/.test(code));

    expect(withUseState.map(({ name }) => name)).toEqual(INNER_LISTS);
  });

  it("e recua quando a página guardada deixou de existir", () => {
    const listings = files.filter(({ code }) => /\[page, \w+\] = useScreen/.test(code));

    expect(listings.length).toBeGreaterThan(20);
    expect(
      listings.filter(({ code }) => !code.includes("usePageInRange(page")).map(({ name }) => name),
    ).toEqual([]);
  });
});
