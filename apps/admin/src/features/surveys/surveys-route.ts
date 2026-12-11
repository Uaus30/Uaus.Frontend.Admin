/**
 * Caminhos das pesquisas (Marketing › Pesquisas, 10/12/2026). A lista aponta
 * para o formulário de cada pesquisa, e o formulário volta para a lista; desde
 * 11/12/2026 o formulário leva aos resultados, e os resultados à correção da
 * última entrevista. Todos os lados usam estas funções, para o caminho não
 * divergir no primeiro rename.
 */
export const SURVEYS_PATH = "/marketing/pesquisas";

/** Padrão da rota do formulário (`:key` é a chave da pesquisa no catálogo da API). */
export const SURVEY_FORM_PATH = `${SURVEYS_PATH}/:key`;

/** O formulário da pesquisa — o link que vale salvar na tela inicial do celular. */
export function surveyFormPath(key: string): string {
  return `${SURVEYS_PATH}/${encodeURIComponent(key)}`;
}

/** Padrão da rota dos resultados (os gráficos) de uma pesquisa (11/12/2026). */
export const SURVEY_RESULTS_PATH = `${SURVEYS_PATH}/:key/resultados`;

/** Os resultados da pesquisa: o botão "Resultados" do formulário leva para cá. */
export function surveyResultsPath(key: string): string {
  return `${surveyFormPath(key)}/resultados`;
}

/** Padrão da rota da correção de uma entrevista (11/12/2026). */
export const SURVEY_RESPONSE_EDIT_PATH = `${SURVEYS_PATH}/:key/respostas/:id`;

/** A correção de uma entrevista gravada. */
export function surveyResponseEditPath(key: string, id: number): string {
  return `${surveyFormPath(key)}/respostas/${id}`;
}
