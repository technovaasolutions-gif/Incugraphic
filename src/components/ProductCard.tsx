import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { Placeholder } from "./Placeholder";

type Props = {
  slug: string;
  name: string;
  basePrice: number;
  quoteOnly: boolean;
  image: string | null;
  categorySlug: string;
};

export function ProductCard({ slug, name, basePrice, quoteOnly, image, categorySlug }: Props) {
  return (
    <Link href={`/producto/${slug}`} className="card group block overflow-hidden transition-shadow hover:shadow-lg">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={name} className="aspect-square w-full object-cover" />
      ) : (
        <Placeholder category={categorySlug} className="aspect-square w-full" />
      )}
      <div className="p-4">
        <h3 className="font-display font-semibold group-hover:text-brand">{name}</h3>
        <p className="mt-1 text-sm text-muted">{quoteOnly ? "Bajo cotización" : `Desde ${formatMoney(basePrice)}`}</p>
      </div>
    </Link>
  );
}
