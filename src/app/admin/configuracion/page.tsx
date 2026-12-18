import type { Metadata } from "next";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/admin-auth";
import {
  deleteCategory, deleteCoupon, deleteZone, saveCategory, saveCoupon, saveZone,
} from "@/server/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { EmptyCatalogNotice } from "@/components/EmptyCatalogNotice";

export const metadata: Metadata = { title: "Configuración", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OK: Record<string, string> = {
  catalogo: "Catálogo de ejemplo cargado. Ya puedes editarlo.",
  categoria: "Categorías actualizadas.",
  envio: "Zonas de envío actualizadas.",
  cupon: "Cupones actualizados.",
};
const ERR: Record<string, string> = {
  "no-vacia": "La tienda ya tiene datos: el catálogo de ejemplo sólo se carga cuando está vacía.",
  "categoria-datos": "Revisa la categoría: nombre de 2+ letras y slug con minúsculas, números y guiones.",
  "categoria-repetida": "Ya existe una categoría con ese slug.",
  "categoria-con-productos": "No se puede borrar una categoría que tiene productos. Mueve o borra primero esos productos.",
  "envio-datos": "Revisa la zona de envío: nombre y precio son obligatorios.",
  "cupon-datos": "Revisa el cupón: código de 3+ caracteres (letras, números, - o _) y un valor válido (porcentaje hasta 100).",
  "cupon-repetido": "Ya existe un cupón con ese código.",
};

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [categories, zones, coupons] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } }),
    db.shippingZone.findMany({ orderBy: { sortOrder: "asc" } }),
    db.coupon.findMany({ orderBy: { code: "asc" } }),
  ]);
  const small = "field !py-1.5";

  return (
    <div className="max-w-4xl">
      <AdminNav />
      <h1 className="font-display text-2xl font-extrabold">Configuración</h1>
      {sp.ok && OK[sp.ok] && <p className="mt-3 rounded-lg bg-sun p-3 text-sm font-medium" role="status">{OK[sp.ok]}</p>}
      {sp.error && ERR[sp.error] && <p className="err mt-3" role="alert">{ERR[sp.error]}</p>}
      <div className="mt-4"><EmptyCatalogNotice /></div>

      <section className="card mt-6 p-5" aria-labelledby="cat">
        <h2 id="cat" className="font-display text-lg font-bold">Categorías</h2>
        <div className="mt-3 space-y-3">
          {categories.map((c) => (
            <div key={c.id} className="flex flex-wrap items-end gap-2 border-b border-line pb-3">
              <form action={saveCategory} className="flex flex-1 flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="text-xs">Nombre<input name="name" defaultValue={c.name} required className={small} /></label>
                <label className="text-xs">Slug (URL)<input name="slug" defaultValue={c.slug} required className={small} /></label>
                <label className="min-w-48 flex-1 text-xs">Descripción<input name="description" defaultValue={c.description} className={small} /></label>
                <label className="w-20 text-xs">Orden<input name="sortOrder" type="number" min={0} defaultValue={c.sortOrder} className={small} /></label>
                <button className="btn btn-ghost !py-1.5">Guardar</button>
              </form>
              <form action={deleteCategory}>
                <input type="hidden" name="id" value={c.id} />
                <button className="text-sm text-red-700 underline" title={c._count.products ? `Tiene ${c._count.products} producto(s)` : ""}>Eliminar</button>
              </form>
            </div>
          ))}
          {categories.length === 0 && <p className="text-sm text-muted">Aún no hay categorías.</p>}
        </div>
        <form action={saveCategory} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-xs">Nueva categoría<input name="name" required placeholder="Ej. Polerones" className={small} /></label>
          <label className="text-xs">Slug (URL)<input name="slug" required placeholder="polerones" className={small} /></label>
          <label className="min-w-48 flex-1 text-xs">Descripción<input name="description" className={small} /></label>
          <label className="w-20 text-xs">Orden<input name="sortOrder" type="number" min={0} defaultValue={categories.length + 1} className={small} /></label>
          <button className="btn btn-primary !py-1.5">Agregar</button>
        </form>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="env">
        <h2 id="env" className="font-display text-lg font-bold">Zonas de envío</h2>
        <p className="mt-1 text-xs text-muted">Precios en la moneda de la tienda (ejemplo: {formatMoney(7000)}). «Gratis desde» es opcional: si el subtotal (con descuento) lo alcanza, el envío no se cobra.</p>
        <div className="mt-3 space-y-3">
          {zones.map((z) => (
            <div key={z.id} className="flex flex-wrap items-end gap-2 border-b border-line pb-3">
              <form action={saveZone} className="flex flex-1 flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={z.id} />
                <label className="min-w-56 flex-1 text-xs">Nombre<input name="name" defaultValue={z.name} required className={small} /></label>
                <label className="w-28 text-xs">Precio<input name="price" type="number" min={0} defaultValue={z.price} required className={small} /></label>
                <label className="w-32 text-xs">Gratis desde<input name="freeOver" type="number" min={1} defaultValue={z.freeOver ?? ""} className={small} /></label>
                <label className="w-20 text-xs">Orden<input name="sortOrder" type="number" min={0} defaultValue={z.sortOrder} className={small} /></label>
                <button className="btn btn-ghost !py-1.5">Guardar</button>
              </form>
              <form action={deleteZone}><input type="hidden" name="id" value={z.id} /><button className="text-sm text-red-700 underline">Eliminar</button></form>
            </div>
          ))}
          {zones.length === 0 && <p className="text-sm text-red-700">Sin zonas de envío los clientes no pueden terminar su compra. Agrega al menos una.</p>}
        </div>
        <form action={saveZone} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1 text-xs">Nueva zona<input name="name" required placeholder="Ej. Región Metropolitana (1-2 días)" className={small} /></label>
          <label className="w-28 text-xs">Precio<input name="price" type="number" min={0} required className={small} /></label>
          <label className="w-32 text-xs">Gratis desde<input name="freeOver" type="number" min={1} className={small} /></label>
          <label className="w-20 text-xs">Orden<input name="sortOrder" type="number" min={0} defaultValue={zones.length + 1} className={small} /></label>
          <button className="btn btn-primary !py-1.5">Agregar</button>
        </form>
      </section>

      <section className="card mt-6 p-5" aria-labelledby="cup">
        <h2 id="cup" className="font-display text-lg font-bold">Cupones de descuento</h2>
        <div className="mt-3 space-y-3">
          {coupons.map((c) => (
            <div key={c.id} className="flex flex-wrap items-end gap-2 border-b border-line pb-3">
              <form action={saveCoupon} className="flex flex-1 flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="w-36 text-xs">Código<input name="code" defaultValue={c.code} required className={`${small} uppercase`} /></label>
                <label className="w-32 text-xs">Tipo
                  <select name="kind" defaultValue={c.percentOff ? "percent" : "amount"} className={small}><option value="percent">Porcentaje %</option><option value="amount">Monto fijo</option></select>
                </label>
                <label className="w-24 text-xs">Valor<input name="value" type="number" min={1} defaultValue={c.percentOff ?? c.amountOff ?? 1} required className={small} /></label>
                <label className="w-32 text-xs">Compra mínima<input name="minSubtotal" type="number" min={0} defaultValue={c.minSubtotal} className={small} /></label>
                <label className="w-36 text-xs">Vence<input name="expiresAt" type="date" defaultValue={c.expiresAt ? c.expiresAt.toISOString().slice(0, 10) : ""} className={small} /></label>
                <label className="flex items-center gap-1 pb-2 text-xs"><input type="checkbox" name="active" defaultChecked={c.active} /> Activo</label>
                <button className="btn btn-ghost !py-1.5">Guardar</button>
              </form>
              <form action={deleteCoupon}><input type="hidden" name="id" value={c.id} /><button className="text-sm text-red-700 underline">Eliminar</button></form>
            </div>
          ))}
          {coupons.length === 0 && <p className="text-sm text-muted">Sin cupones.</p>}
        </div>
        <form action={saveCoupon} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="w-36 text-xs">Nuevo cupón<input name="code" required placeholder="VERANO15" className={`${small} uppercase`} /></label>
          <label className="w-32 text-xs">Tipo
            <select name="kind" className={small}><option value="percent">Porcentaje %</option><option value="amount">Monto fijo</option></select>
          </label>
          <label className="w-24 text-xs">Valor<input name="value" type="number" min={1} required className={small} /></label>
          <label className="w-32 text-xs">Compra mínima<input name="minSubtotal" type="number" min={0} className={small} /></label>
          <label className="w-36 text-xs">Vence<input name="expiresAt" type="date" className={small} /></label>
          <label className="flex items-center gap-1 pb-2 text-xs"><input type="checkbox" name="active" defaultChecked /> Activo</label>
          <button className="btn btn-primary !py-1.5">Agregar</button>
        </form>
      </section>
    </div>
  );
}
