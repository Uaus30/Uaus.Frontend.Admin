import { matchRoute, type useRouter } from "wouter";
import { ROUTES } from "@/routes";

/**
 * Diz se alguém já mexeu na tela que está aberta.
 *
 * Serve à atualização automática (`useAppUpdate`): recarregar uma tela em que
 * ninguém tocou não perde nada, porque ela volta igual. Tocou, pode haver campo
 * preenchido, foto trocada, filtro escolhido — e nenhum componente precisa avisar:
 * tecla e toque valem como "mexeu". Uma lista de telas "que têm formulário" ficaria
 * velha na primeira tela nova.
 */

type Parser = ReturnType<typeof useRouter>["parser"];

/**
 * A tela aberta: a ROTA que responde pelo endereço, e não o endereço.
 *
 * Um `<Route>` só mantém a página montada entre `/produtos` e
 * `/produtos/39/detalhes`, com o filtro da listagem e o cadastro que está sendo
 * salvo dentro dela (o produto novo troca o próprio endereço no meio do salvar).
 * Tratar os dois como telas diferentes recarregaria a página nesses dois momentos.
 */
function screenOf(parser: Parser, pathname: string): string {
  const route = ROUTES.find((item) => matchRoute(parser, item.matchPath ?? item.path, pathname)[0]);
  return route?.path ?? pathname;
}

/**
 * Começa a observar. `onArrive` é chamado ao trocar de tela, com ela ainda intocada.
 *
 * Os eventos `pushState` e `replaceState` são do wouter, que os dispara no `window`
 * — o navegador só avisa o voltar e o avançar (`popstate`).
 *
 * @param parser O do roteador (`useRouter`), para a rota casar como no `App.tsx`.
 */
export function watchScreenActivity(parser: Parser, onArrive: () => void) {
  let screen = screenOf(parser, window.location.pathname);
  // Endereço com `?` é instrução de uma vez só ("abra a aba Estoque com esta
  // entrada"): a tela lê e apaga. Recarregar ali perderia a instrução.
  let touched = window.location.search !== "";

  const touch = () => {
    touched = true;
  };
  const navigated = () => {
    const next = screenOf(parser, window.location.pathname);
    if (next === screen) return;

    screen = next;
    touched = window.location.search !== "";
    if (!touched) onArrive();
  };

  const USE = ["pointerdown", "keydown", "input"] as const;
  const NAVIGATION = ["pushState", "replaceState", "popstate"] as const;

  // Captura: um `stopPropagation` no meio do caminho não pode esconder o toque.
  USE.forEach((name) => window.addEventListener(name, touch, true));
  NAVIGATION.forEach((name) => window.addEventListener(name, navigated));

  return {
    isUntouched: () => !touched,
    stop: () => {
      USE.forEach((name) => window.removeEventListener(name, touch, true));
      NAVIGATION.forEach((name) => window.removeEventListener(name, navigated));
    },
  };
}
