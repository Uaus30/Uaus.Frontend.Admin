/**
 * Hooks e funções de acesso à API, por domínio.
 *
 * Este barrel existe para o import público não mudar: os apps continuam
 * escrevendo `from "@workspace/api-client-react"`. Ao acrescentar um recurso,
 * crie o arquivo do domínio e exporte-o aqui.
 */

export * from "./auth";
export * from "./users";
export * from "./customers";
export * from "./products";
export * from "./sales";
export * from "./sale-returns";
export * from "./buyer-answers";
export * from "./categories";
export * from "./tags";
export * from "./suppliers";
export * from "./purchases";
export * from "./purchase-entry-cost";
export * from "./logs";
export * from "./health";
export * from "./payment-methods";
export * from "./cash-register";
export * from "./pdv";
export * from "./stock-write-offs";
export * from "./financial";
export * from "./financial-closings";
export * from "./capital-contributions";
export * from "./inventory-dashboard";
export * from "./purchase-budget";
export * from "./wallet";
export * from "./cash-counts";
export * from "./product-labels";
export * from "./coupons";
export * from "./promotions";
export * from "./campaigns";
export * from "./storefront";
export * from "./low-stock";
export * from "./stock-counts";
export * from "./purchase-orders";
export * from "./supplier-performance";
export * from "./product-abc";
export * from "./product-performance";
export * from "./period-comparison";
export * from "./profit-leaders";
export * from "./product-anomalies";
export * from "./site-metrics";
export * from "./task-cards";
export * from "./daily-notes";
export * from "./loyalty";
export * from "./customer-profile-report";
export * from "./catalogs";
export * from "./public-survey";
export * from "./surveys";
export * from "./store-tips";
