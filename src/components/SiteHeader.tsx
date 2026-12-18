import Link from "next/link";
import { db } from "@/lib/db";
import { ANNOUNCEMENT } from "@/lib/config";
import { formatMoney } from "@/lib/money";
import { subtotalOf } from "@/lib/pricing";
import { loadCart } from "@/server/cart";
import { CartIcon, ChevronDown, MenuIcon, SearchIcon } from "./Icons";

function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Incugraphic, ir al inicio" className={`font-display text-2xl font-extrabold tracking-[0.14em] uppercase sm:text-3xl ${className}`}>
      Incugraphic
    </Link>
  );
}

export async function SiteHeader() {
  const [categories, cart] = await Promise.all([
    db.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: { products: { where: { active: true }, orderBy: { createdAt: "asc" }, take: 8, select: { slug: true, name: true } } },
    }),
    loadCart(),
  ]);
  const qty = cart.reduce((n, l) => n + l.quantity, 0);
  const total = subtotalOf(cart);

  const navLink = "relative block px-4 py-3 text-xs font-semibold tracking-wider uppercase hover:underline hover:decoration-2 hover:underline-offset-8";

  return (
    <header className="sticky top-0 z-30 bg-white shadow-[0_1px_0_var(--color-line)]">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-2">Saltar al contenido</a>
      <div className="bg-ink px-4 py-2 text-center text-[0.68rem] font-semibold tracking-wider text-white uppercase sm:text-xs">{ANNOUNCEMENT}</div>

      <div className="mx-auto grid max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 md:grid-cols-[1fr_auto_1fr] md:gap-6 md:py-4">
        <details className="relative md:hidden">
          <summary className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-md border border-ink [&::-webkit-details-marker]:hidden" aria-label="Abrir menú">
            <MenuIcon />
          </summary>
          <nav aria-label="Menú móvil" className="absolute top-14 left-0 z-40 w-72 rounded-xl border border-line bg-white p-3 shadow-xl">
            <ul className="space-y-1 text-sm font-semibold">
              <li><Link className="block rounded-md px-3 py-2 hover:bg-sun" href="/">Inicio</Link></li>
              <li><Link className="block rounded-md px-3 py-2 hover:bg-sun" href="/catalogo?ofertas=1">Ofertas</Link></li>
              {categories.map((c) => <li key={c.id}><Link className="block rounded-md px-3 py-2 hover:bg-sun" href={`/categoria/${c.slug}`}>{c.name}</Link></li>)}
              <li><Link className="block rounded-md px-3 py-2 hover:bg-sun" href="/cotizar">Cotizar figura</Link></li>
              <li><Link className="block rounded-md px-3 py-2 hover:bg-sun" href="/seguimiento">Mi pedido</Link></li>
            </ul>
          </nav>
        </details>

        <form action="/catalogo" role="search" className="hidden items-center rounded-lg border-2 border-ink bg-white px-3 md:flex">
          <SearchIcon className="shrink-0" />
          <label htmlFor="header-q" className="sr-only">Buscar productos</label>
          <input id="header-q" name="q" placeholder="Buscar producto…" className="w-full bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted" />
        </form>

        <div className="justify-self-center"><Wordmark /></div>

        <div className="flex items-center justify-self-end gap-3">
          <Link href="/seguimiento" className="hidden text-xs font-semibold tracking-wider uppercase hover:underline lg:block">Mi pedido</Link>
          <Link href="/carrito" aria-label={`Carrito, ${qty} artículos, ${formatMoney(total)}`} className="flex items-center gap-2 text-sm font-semibold">
            <span className="hidden sm:inline">{formatMoney(total)}</span>
            <span className="relative">
              <CartIcon className="h-7 w-7" />
              <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[0.65rem] font-bold text-white">{qty}</span>
            </span>
          </Link>
        </div>
      </div>

      <form action="/catalogo" role="search" className="mx-4 mb-3 flex items-center rounded-lg border-2 border-ink px-3 md:hidden">
        <SearchIcon className="shrink-0" />
        <label htmlFor="header-q-m" className="sr-only">Buscar productos</label>
        <input id="header-q-m" name="q" placeholder="Buscar producto…" className="w-full bg-transparent px-2 py-2 text-sm outline-none" />
      </form>

      <nav aria-label="Principal" className="hidden border-t border-line md:block">
        <ul className="mx-auto flex max-w-6xl flex-wrap justify-center">
          <li><Link href="/" className={navLink}>Inicio</Link></li>
          <li><Link href="/catalogo?ofertas=1" className={navLink}>Ofertas</Link></li>
          {categories.map((c) => (
            <li key={c.id} className="group relative">
              <Link href={`/categoria/${c.slug}`} className={`${navLink} inline-flex items-center gap-1.5`}>
                {c.name} <ChevronDown />
              </Link>
              <div className="invisible absolute top-full left-0 z-40 w-64 rounded-b-xl border border-line bg-white p-2 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                <ul className="text-sm">
                  {c.products.map((p) => (
                    <li key={p.slug}><Link href={`/producto/${p.slug}`} className="block rounded-md px-3 py-2 hover:bg-sun">{p.name}</Link></li>
                  ))}
                  <li><Link href={`/categoria/${c.slug}`} className="block rounded-md px-3 py-2 font-semibold hover:bg-sun">Ver todo en {c.name} →</Link></li>
                </ul>
              </div>
            </li>
          ))}
          <li><Link href="/cotizar" className={navLink}>Cotizar figura</Link></li>
        </ul>
      </nav>
    </header>
  );
}
