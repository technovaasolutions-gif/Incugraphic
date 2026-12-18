import Link from "next/link";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { discountPercent } from "@/lib/pricing";
import { Carousel } from "@/components/Carousel";
import { HeroSlider } from "@/components/HeroSlider";
import { Placeholder } from "@/components/Placeholder";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

function Title({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h2 id={id} className="section-title">{children}</h2>
      <div aria-hidden className="mx-auto mt-3 h-1 w-14 bg-ink" />
    </div>
  );
}

export default async function Home() {
  const [categories, products] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.product.findMany({ where: { active: true }, include: { category: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const offers = products.filter((p) => discountPercent(p.basePrice, p.compareAtPrice) > 0);
  const featured = products.filter((p) => !offers.includes(p));

  const card = (p: (typeof products)[number]) => (
    <ProductCard slug={p.slug} name={p.name} basePrice={p.basePrice} compareAtPrice={p.compareAtPrice}
      quoteOnly={p.quoteOnly} image={asStringArray(p.images)[0] ?? null} categorySlug={p.category.slug} />
  );

  return (
    <div className="-my-8">
      {/* El banner ocupa todo el ancho de la ventana, fuera del contenedor de 6xl */}
      <div className="relative left-1/2 w-screen -translate-x-1/2">
        <HeroSlider />
      </div>

      {offers.length > 0 && (
        <section aria-labelledby="ofertas" className="pt-16">
          <Title id="ofertas">Ofertas</Title>
          <Carousel label="Ofertas">{offers.map((p) => <div key={p.id} className="h-full">{card(p)}</div>)}</Carousel>
        </section>
      )}

      <section aria-labelledby="categorias" className="pt-16">
        <Title id="categorias">Categorías</Title>
        <Carousel label="Categorías">
          {categories.map((c) => (
            <Link key={c.id} href={`/categoria/${c.slug}`} className="group block text-center">
              <div className="overflow-hidden rounded-xl border border-line">
                <Placeholder category={c.slug} className="aspect-square w-full transition-transform duration-300 group-hover:scale-105" />
              </div>
              <p className="mt-3 text-sm font-bold tracking-wider uppercase group-hover:underline">{c.name}</p>
            </Link>
          ))}
        </Carousel>
        <div className="mt-8 flex justify-center">
          <Link href="/catalogo" className="btn btn-primary">Ver todos los productos</Link>
        </div>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="destacados" className="pt-16">
          <Title id="destacados">Productos destacados</Title>
          <Carousel label="Productos destacados">{featured.map((p) => <div key={p.id} className="h-full">{card(p)}</div>)}</Carousel>
        </section>
      )}
    </div>
  );
}
