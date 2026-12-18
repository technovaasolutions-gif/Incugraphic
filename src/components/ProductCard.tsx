import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { discountPercent } from "@/lib/pricing";
import { Placeholder } from "./Placeholder";

type Props = {
  slug: string;
  name: string;
  basePrice: number;
  compareAtPrice?: number | null;
  quoteOnly: boolean;
  image: string | null;
  categorySlug: string;
};

export function ProductCard({ slug, name, basePrice, compareAtPrice, quoteOnly, image, categorySlug }: Props) {
  const off = quoteOnly ? 0 : discountPercent(basePrice, compareAtPrice);
  const href = `/producto/${slug}`;

  return (
    <article className="group flex h-full flex-col">
      <Link href={href} tabIndex={-1} aria-hidden className="relative block overflow-hidden rounded-xl border border-line bg-neutral-100">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <Placeholder category={categorySlug} className="aspect-square w-full transition-transform duration-300 group-hover:scale-105" />
        )}
        {off > 0 && (
          <span className="absolute top-2 left-2 rounded-full bg-ink px-2.5 py-1 text-[0.7rem] font-bold text-white">−{off}%</span>
        )}
      </Link>
      <h3 className="mt-3 text-center text-sm leading-snug font-semibold">
        <Link href={href} className="hover:underline">{name}</Link>
      </h3>
      <p className="mt-1 text-center text-sm">
        {quoteOnly ? (
          <span className="text-muted">Bajo cotización</span>
        ) : (
          <>
            {off > 0 && <span className="mr-2 text-muted line-through">{formatMoney(compareAtPrice!)}</span>}
            <span className="font-bold">{formatMoney(basePrice)}</span>
          </>
        )}
      </p>
      <div className="mt-auto flex justify-center pt-3">
        <Link href={href} className="btn btn-ghost !px-5 !py-2">{quoteOnly ? "Cotizar" : "Personalizar"}</Link>
      </div>
    </article>
  );
}
