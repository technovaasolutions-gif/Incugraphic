import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { discountPercent } from "@/lib/pricing";
import { ProductCard } from "@/components/ProductCard";

export const metadata: Metadata = { title: "Catálogo" };
export const dynamic = "force-dynamic";

export default async function Catalog({ searchParams }: { searchParams: Promise<{ q?: string; ofertas?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const onlyOffers = sp.ofertas === "1";
  const [categories, all] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.product.findMany({
      where: { active: true, ...(q ? { OR: [{ name: { contains: q } }, { description: { contains: q } }] } : {}) },
      include: { category: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const products = onlyOffers ? all.filter((p) => discountPercent(p.basePrice, p.compareAtPrice) > 0) : all;

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold">{onlyOffers ? "Ofertas" : "Catálogo"}</h1>
      <form action="/catalogo" className="mt-4 flex max-w-md gap-2" role="search">
        <label htmlFor="q" className="sr-only">Buscar productos</label>
        <input id="q" name="q" defaultValue={q} placeholder="Buscar: taza, agenda, llavero…" className="field" />
        <button className="btn btn-primary">Buscar</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {categories.map((c) => (
          <Link key={c.id} href={`/categoria/${c.slug}`} className="btn btn-ghost !px-3 !py-1.5">{c.name}</Link>
        ))}
      </div>
      {products.length === 0 ? (
        <p className="mt-8">No encontramos productos para &ldquo;{q}&rdquo;.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} slug={p.slug} name={p.name} basePrice={p.basePrice} compareAtPrice={p.compareAtPrice} quoteOnly={p.quoteOnly}
              image={asStringArray(p.images)[0] ?? null} categorySlug={p.category.slug} />
          ))}
        </div>
      )}
    </div>
  );
}
