import type { Metadata } from "next";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { subtotalOf } from "@/lib/pricing";
import { loadCart } from "@/server/cart";
import { removeItem, updateQuantity } from "@/server/actions/cart";
import { Placeholder } from "@/components/Placeholder";

export const metadata: Metadata = { title: "Carrito", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CartPage() {
  const lines = await loadCart();
  const subtotal = subtotalOf(lines);

  if (lines.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-display text-3xl font-extrabold">Tu carrito está vacío</h1>
        <Link href="/catalogo" className="btn btn-primary mt-6">Ver catálogo</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div>
        <h1 className="font-display text-3xl font-extrabold">Carrito</h1>
        <ul className="mt-6 space-y-4">
          {lines.map((l) => (
            <li key={l.id} className="card flex gap-4 p-4">
              <Placeholder category="agendas" className="hidden h-20 w-20 shrink-0 rounded-xl text-3xl sm:flex" />
              <div className="min-w-0 flex-1">
                <Link href={`/producto/${l.slug}`} className="font-semibold hover:text-brand">{l.name}</Link>
                {l.variantName && <p className="text-sm text-muted">{l.variantName}</p>}
                <ul className="mt-1 text-sm text-muted">
                  {l.options.filter((o) => l.personalization[o.key]).map((o) => (
                    <li key={o.key}>
                      {o.label}: {o.type === "IMAGE" ? "imagen adjunta" : l.personalization[o.key]}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <form action={updateQuantity} className="flex items-center gap-2">
                    <input type="hidden" name="itemId" value={l.id} />
                    <label htmlFor={`q-${l.id}`} className="sr-only">Cantidad</label>
                    <input id={`q-${l.id}`} name="quantity" type="number" min={1} max={500} defaultValue={l.quantity} className="field !w-20 !py-1.5" />
                    <button className="btn btn-ghost !px-3 !py-1.5">Actualizar</button>
                  </form>
                  <form action={removeItem}>
                    <input type="hidden" name="itemId" value={l.id} />
                    <button className="text-sm text-red-700 underline">Quitar</button>
                  </form>
                </div>
              </div>
              <p className="font-semibold">{formatMoney(l.unitPrice * l.quantity)}</p>
            </li>
          ))}
        </ul>
      </div>
      <aside className="card h-fit p-5">
        <h2 className="font-display text-lg font-bold">Resumen</h2>
        <div className="mt-3 flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
        <p className="mt-1 text-xs text-muted">El envío y los cupones se calculan en el siguiente paso.</p>
        <Link href="/checkout" className="btn btn-primary mt-5 w-full">Continuar al pago</Link>
      </aside>
    </div>
  );
}
