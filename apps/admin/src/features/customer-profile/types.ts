/** Os atalhos de período do relatório. O padrão é o mês corrente. */
export type CustomerProfilePreset = "this-month" | "last-month" | "30-days" | "90-days";

/** Uma linha das tabelas de perfil: a fatia com o rótulo e as duas fontes. */
export interface ProfileSliceRow {
  code: number;
  label: string;
  /** Vendas sem cliente com esta fatia anotada no caixa. */
  observed: number;
  /** Vendas com cliente cuja ficha cai nesta fatia. */
  registered: number;
  revenue: number;
  averageTicket: number;
}

/** Um dia do gráfico de clientes novos, já separado nas duas pilhas. */
export interface NewCustomersPoint {
  date: string;
  identified: number;
  anonymous: number;
}
