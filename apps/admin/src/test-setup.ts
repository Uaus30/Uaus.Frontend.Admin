import { beforeEach } from "vitest";
import { clearScreenState } from "./lib/screen-state";

/**
 * Roda antes de cada teste do Admin.
 *
 * O histórico do jsdom é um só por arquivo: sem limpar, o filtro que um teste
 * escolheu voltaria no seguinte, como volta para quem recarrega a tela.
 */
beforeEach(() => clearScreenState());
