import { BadgePercent, PackageCheck, Sparkles, type LucideIcon } from "lucide-react";
import type { SpotlightBannerKind } from "../types";

/** O ícone de cada banner de destaque — nos menus da listagem e do detalhe do produto. */
export const SPOTLIGHT_ICON: Record<SpotlightBannerKind, LucideIcon> = {
  new: Sparkles,
  offer: BadgePercent,
  restock: PackageCheck,
};
