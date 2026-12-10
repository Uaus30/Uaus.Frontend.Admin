/**
 * Caminhos das pesquisas (Marketing › Pesquisas, 10/12/2026). A lista aponta
 * para o formulário de cada pesquisa, e o formulário volta para a lista: os dois
 * lados usam estas funções, para o caminho não divergir no primeiro rename.
 */
export const SURVEYS_PATH = "/marketing/pesquisas";

/** Padrão da rota do formulário (`:key` é a chave da pesquisa no catálogo da API). */
export const SURVEY_FORM_PATH = `${SURVEYS_PATH}/:key`;

/** O formulário da pesquisa — o link que vale salvar na tela inicial do celular. */
export function surveyFormPath(key: string): string {
  return `${SURVEYS_PATH}/${encodeURIComponent(key)}`;
}
