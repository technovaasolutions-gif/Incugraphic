import Link from "next/link";
import { db } from "@/lib/db";
import { SITE_NAME } from "@/lib/config";
import { getCartId } from "@/server/cart";

export async function SiteHeader() {
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } });
  const cartId = await getCartId(false);
  const count = cartId ? await db.cartItem.aggregate({ where: { cartId }, _sum: { quantity: true } }) : null;
  const qty = count?._sum.quantity ?? 0;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="font-display text-xl font-extrabold tracking-tight">
          <span className="text-brand">Incu</span>graphic
          <span className="sr-only"> — {SITE_NAME}</span>
        </Link>
        <nav aria-label="Categorías" className="hidden flex-1 gap-5 text-sm font-medium md:flex">
          {categories.map((c) => (
            <Link key={c.slug} href={`/categoria/${c.slug}`} className="hover:text-brand">
              {c.name}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <Link href="/seguimiento" className="hidden hover:text-brand sm:block">Mi pedido</Link>
          <Link href="/carrito" className="btn btn-ghost" aria-label={`Carrito, ${qty} artículos`}>
            🛒 <span>{qty}</span>
          </Link>
        </div>
      </div>
      <nav aria-label="Categorías (móvil)" className="flex gap-4 overflow-x-auto px-4 pb-2 text-sm font-medium md:hidden">
        {categories.map((c) => (
          <Link key={c.slug} href={`/categoria/${c.slug}`} className="whitespace-nowrap">
            {c.name}
          </Link>
        ))}
      </nav>
    </header>
  );
}
