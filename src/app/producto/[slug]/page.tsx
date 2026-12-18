import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { SITE_URL, CURRENCY } from "@/lib/config";
import { Personalizer } from "@/components/Personalizer";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const getProduct = (slug: string) =>
  db.product.findFirst({
    where: { slug, active: true },
    include: { category: true, variants: { orderBy: { sortOrder: "asc" } }, options: { orderBy: { sortOrder: "asc" } } },
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  return p ? { title: p.name, description: p.description.slice(0, 155) } : {};
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    url: `${SITE_URL}/producto/${product.slug}`,
    ...(asStringArray(product.images)[0] ? { image: asStringArray(product.images) } : {}),
    ...(product.quoteOnly ? {} : { offers: { "@type": "Offer", priceCurrency: CURRENCY, price: product.basePrice, availability: "https://schema.org/InStock" } }),
  };

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Ruta" className="mb-4 text-sm text-muted">
        <Link href="/catalogo" className="hover:text-brand">Catálogo</Link> /{" "}
        <Link href={`/categoria/${product.category.slug}`} className="hover:text-brand">{product.category.name}</Link>
      </nav>
      <h1 className="font-display text-3xl font-extrabold">{product.name}</h1>
      <p className="mt-2 max-w-2xl text-muted">{product.description}</p>

      <div className="mt-8">
        {product.quoteOnly ? (
          <div className="card max-w-xl p-6">
            <p className="font-semibold">Este producto se hace bajo cotización.</p>
            <p className="mt-1 text-sm text-muted">Cada figura es única. Cuéntanos tu idea y te respondemos con precio y tiempo de entrega.</p>
            <Link href={`/cotizar?producto=${product.id}`} className="btn btn-primary mt-4">Solicitar cotización</Link>
          </div>
        ) : (
          <Personalizer
            productId={product.id}
            categorySlug={product.category.slug}
            basePrice={product.basePrice}
            variants={product.variants.map((v) => ({ id: v.id, name: v.name, priceDelta: v.priceDelta }))}
            options={product.options.map((o) => ({
              key: o.key, label: o.label, type: o.type, required: o.required, config: (o.config ?? {}) as Record<string, unknown>,
            }))}
          />
        )}
      </div>
    </article>
  );
}
