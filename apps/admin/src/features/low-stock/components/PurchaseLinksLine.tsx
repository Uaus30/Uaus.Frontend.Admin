import { ExternalLink } from "lucide-react";
import type { LowStockItem } from "../types";
import { shortDate } from "../lib/shopping-list";

/** O servidor só aceita http(s) na compra; a entrada antiga não conferia. */
const WEB_LINK = /^https?:\/\//i;

/**
 * Os links das últimas compras do produto, embaixo do nome (19/12/2026): "Shopee
 * 25/09/26 ↗". Um toque abre o anúncio, que é onde se recompra — antes era preciso
 * achar a compra antiga, abri-la e copiar o link.
 *
 * Fica na coluna do produto, e não no menu da linha, para aparecer em toda largura
 * e nas duas telas. Produto que nunca teve link (atacado, quase sempre) não ganha
 * linha nenhuma.
 */
export function PurchaseLinksLine({ item }: { item: LowStockItem }) {
  const links = (item.lastPurchaseLinks ?? []).filter((link) => WEB_LINK.test(link.url));
  if (links.length === 0) return null;

  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {links.map((link) => (
        <a
          key={link.url}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          title={link.url}
          aria-label={`Abrir o link da compra de ${shortDate(link.purchaseDate)} em ${link.supplierName}`}
          className="inline-flex items-center gap-1 py-0.5 font-medium text-primary hover:underline"
        >
          {link.supplierName} {shortDate(link.purchaseDate)}
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      ))}
    </p>
  );
}
