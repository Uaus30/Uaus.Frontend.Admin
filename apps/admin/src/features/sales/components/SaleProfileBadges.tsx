import { Badge } from "@workspace/ui";
import { describeObservedProfile, type ProfileFields } from "../lib/observed-profile";

const GREEN = "border-emerald-600/40 bg-emerald-500/10 font-normal text-emerald-700 dark:text-emerald-400";

/**
 * O selo verde da lista de vendas (06/12/2026): a primeira compra na loja e o
 * perfil anotado no caixa. Verde porque é o que o PDV pinta de verde no
 * Desempenho: o que o operador fez a mais pela loja.
 */
export function SaleProfileBadges({ sale }: { sale: ProfileFields }) {
  const profile = describeObservedProfile(sale);
  if (!profile && sale.firstPurchase !== true) return null;

  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {sale.firstPurchase === true && (
        <Badge variant="outline" className={GREEN} title="Primeira compra na loja">
          1ª compra
        </Badge>
      )}
      {profile && (
        <Badge variant="outline" className={GREEN} title="Perfil anotado no caixa">
          {profile}
        </Badge>
      )}
    </div>
  );
}
