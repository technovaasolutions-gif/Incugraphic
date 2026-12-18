import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = await db.category.findUnique({ where: { slug } });
  return cat ? { title: cat.name, description: cat.description } : {};
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = await db.category.findUnique({
    where: { slug },
    include: { products: { where: { active: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!category) notFound();

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold">{category.name}</h1>
      <p className="mt-1 text-muted">{category.description}</p>
      {category.products.length === 0 ? (
        <p className="mt-8">Pronto tendremos productos en esta categoría.</p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {category.products.map((p) => (
            <ProductCard key={p.id} slug={p.slug} name={p.name} basePrice={p.basePrice} compareAtPrice={p.compareAtPrice} quoteOnly={p.quoteOnly}
              image={asStringArray(p.images)[0] ?? null} categorySlug={category.slug} />
          ))}
        </div>
      )}
    </div>
  );
}
