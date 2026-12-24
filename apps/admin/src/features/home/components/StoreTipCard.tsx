import { Fragment } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  ArrowRightLeft,
  Handshake,
  Megaphone,
  PackageSearch,
  Rocket,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@workspace/ui";
import {
  buildPublicImageUrl,
  type StoreTipKindName,
  type StoreTipProductDto,
} from "@workspace/api-client-react";
import type { StoreTipView } from "../hooks/useStoreTips";
import { tipProductPath } from "../store-tip-text";

const KIND_ICONS: Record<StoreTipKindName, LucideIcon> = {
  StoppedSelling: PackageSearch,
  PlaceTogether: Handshake,
  MoveShelf: ArrowRightLeft,
  Promotion: Tag,
  Advertise: Megaphone,
  NewArrival: Sparkles,
  RestockChampion: Rocket,
};

/** As fotos dos produtos citados; as do par se sobrepõem um pouco. */
function TipPhotos({ products }: { products: StoreTipProductDto[] }) {
  const photos = products.filter((product) => product.imageUrl);
  if (photos.length === 0) return null;

  return (
    <span aria-hidden="true" className="flex shrink-0 -space-x-4">
      {photos.map((product) => (
        <img
          key={product.productGroupId}
          src={buildPublicImageUrl(product.imageUrl!)}
          alt=""
          className="h-12 w-12 rounded-xl border-2 border-white bg-white object-cover shadow-md @xl:h-20 @xl:w-20 @xl:rounded-2xl"
        />
      ))}
    </span>
  );
}

interface StoreTipCardProps {
  view: StoreTipView;
  isActive: boolean;
}

/**
 * Uma ideia dentro do balão. Todas ficam montadas, uma em cima da outra na mesma
 * célula: a altura do balão é a da mais comprida, e a grade de botões embaixo não
 * pula a cada troca. As que não estão na vez somem também do teclado e do leitor de
 * tela, e não baixam foto.
 */
export function StoreTipCard({ view: { tip, text }, isActive }: StoreTipCardProps) {
  const Icon = KIND_ICONS[tip.kind];
  const products = tip.companion ? [tip.product, tip.companion] : [tip.product];

  return (
    <article
      aria-hidden={!isActive}
      className={cn(
        "grid grid-cols-[auto_1fr] content-start items-center gap-x-3 gap-y-2 [grid-area:1/1] @xl:content-center @xl:gap-x-4",
        isActive ? "animate-tip-in" : "invisible",
      )}
    >
      <div className="empty:hidden @xl:row-span-2 @xl:self-center">
        {isActive && <TipPhotos products={products} />}
      </div>

      <p className="col-start-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-orange-700">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {text.label}
      </p>

      <div className="col-span-2 flex flex-col gap-2 @xl:col-span-1 @xl:col-start-2">
        <p className="text-base font-semibold leading-snug text-orange-950 @xl:text-lg">
          {text.headline.map((part, i) => (
            <Fragment key={i}>
              {typeof part === "string" ? (
                part
              ) : (
                <Link
                  href={tipProductPath(part)}
                  className="rounded font-extrabold text-orange-700 underline decoration-orange-300 decoration-2 underline-offset-2 hover:decoration-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-700"
                >
                  {part.name}
                </Link>
              )}
            </Fragment>
          ))}
        </p>
        <p className="text-sm leading-snug text-orange-900">{text.reason}</p>
        <Link
          href={text.action.href}
          className="group/action inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-orange-700 px-5 text-sm font-bold text-white shadow-md shadow-orange-700/30 transition hover:-translate-y-0.5 hover:bg-orange-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-950 focus-visible:ring-offset-2 active:scale-95"
        >
          {text.action.label}
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover/action:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </article>
  );
}
