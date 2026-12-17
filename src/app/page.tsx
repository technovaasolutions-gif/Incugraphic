import Link from "next/link";
import { db } from "@/lib/db";
import { Placeholder } from "@/components/Placeholder";
import { ProductCard } from "@/components/ProductCard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [categories, featured] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.product.findMany({ where: { active: true }, include: { category: true }, orderBy: { createdAt: "asc" }, take: 8 }),
  ]);

  return (
    <div className="space-y-16">
      <section className="grid items-center gap-8 rounded-3xl bg-gradient-to-br from-sun/50 via-orange-100 to-pink-100 p-8 sm:p-14 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold tracking-wide text-brand-dark uppercase">Hecho a tu medida</p>
          <h1 className="font-display mt-2 text-4xl leading-tight font-extrabold sm:text-5xl">
            Dale tu estilo a cada detalle
          </h1>
          <p className="mt-4 max-w-md text-lg text-ink/80">
            Personaliza agendas, llaveros, vasos y tazas con tu nombre, tu logo o tu foto. Aprueba la prueba de diseño antes de que lo produzcamos.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/catalogo" className="btn btn-primary">Ver catálogo</Link>
            <Link href="/cotizar" className="btn btn-ghost">Cotizar una figura</Link>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3" aria-hidden>
          {["agendas", "tazas", "llaveros", "vasos", "figuras"].map((c) => (
            <Placeholder key={c} category={c} className="aspect-square rounded-2xl text-5xl shadow-sm" />
          ))}
        </div>
      </section>

      <section aria-labelledby="cats">
        <h2 id="cats" className="font-display text-2xl font-bold">Compra por categoría</h2>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c) => (
            <Link key={c.id} href={`/categoria/${c.slug}`} className="card overflow-hidden text-center transition-shadow hover:shadow-lg">
              <Placeholder category={c.slug} className="aspect-[4/3] w-full" />
              <p className="p-3 font-semibold">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="feat">
        <h2 id="feat" className="font-display text-2xl font-bold">Lo más pedido</h2>
        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} slug={p.slug} name={p.name} basePrice={p.basePrice} quoteOnly={p.quoteOnly}
              image={p.images[0] ?? null} categorySlug={p.category.slug} />
          ))}
        </div>
      </section>

      <section className="grid gap-6 rounded-3xl bg-white p-8 sm:grid-cols-3">
        {[
          ["1. Elige y personaliza", "Escribe tu texto, sube tu imagen y mira una vista previa."],
          ["2. Aprueba la prueba", "Te enviamos el diseño final. Sólo producimos cuando lo apruebas."],
          ["3. Recíbelo en casa", "Producimos con cuidado y lo enviamos a tu ciudad."],
        ].map(([t, d]) => (
          <div key={t}>
            <h3 className="font-display font-bold">{t}</h3>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
