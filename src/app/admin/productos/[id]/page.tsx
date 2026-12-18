import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/admin-auth";
import { addOption, addVariant, deleteOption, deleteVariant, saveProduct } from "@/server/actions/admin";
import { AdminNav } from "@/components/AdminNav";

export const metadata: Metadata = { title: "Editar producto", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const error = (await searchParams).error;
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" } });
  const product = id === "nuevo" ? null : await db.product.findUnique({ where: { id }, include: { variants: { orderBy: { sortOrder: "asc" } }, options: { orderBy: { sortOrder: "asc" } } } });
  if (id !== "nuevo" && !product) notFound();

  return (
    <div className="max-w-3xl">
      <AdminNav />
      <h1 className="font-display text-2xl font-extrabold">{product ? product.name : "Nuevo producto"}</h1>
      {error && <p className="err" role="alert">Revisa los datos del formulario (el slug sólo admite minúsculas, números y guiones).</p>}

      <form action={saveProduct} className="card mt-4 grid gap-4 p-5 sm:grid-cols-2">
        {product && <input type="hidden" name="id" value={product.id} />}
        <div><label className="label" htmlFor="name">Nombre</label><input id="name" name="name" required defaultValue={product?.name} className="field" /></div>
        <div><label className="label" htmlFor="slug">Slug (URL)</label><input id="slug" name="slug" required defaultValue={product?.slug} className="field" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="description">Descripción</label><textarea id="description" name="description" rows={4} defaultValue={product?.description} className="field" /></div>
        <div><label className="label" htmlFor="basePrice">Precio base</label><input id="basePrice" name="basePrice" type="number" min={0} required defaultValue={product?.basePrice ?? 0} className="field" /></div>
        <div><label className="label" htmlFor="compareAtPrice">Precio anterior (oferta, opcional)</label><input id="compareAtPrice" name="compareAtPrice" type="number" min={0} defaultValue={product?.compareAtPrice ?? ""} className="field" /></div>
        <div>
          <label className="label" htmlFor="categoryId">Categoría</label>
          <select id="categoryId" name="categoryId" defaultValue={product?.categoryId} className="field" required>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2"><label className="label" htmlFor="image">URL de imagen (opcional)</label><input id="image" name="image" defaultValue={asStringArray(product?.images)[0] ?? ""} className="field" placeholder="/api/files/… o https://…" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Visible en la tienda</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="quoteOnly" defaultChecked={product?.quoteOnly ?? false} /> Sólo bajo cotización</label>
        <div className="sm:col-span-2"><button className="btn btn-primary">Guardar</button></div>
      </form>

      {product && (
        <>
          <section className="card mt-6 p-5">
            <h2 className="font-display text-lg font-bold">Variantes</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {product.variants.map((v) => (
                <li key={v.id} className="flex items-center justify-between border-b border-line pb-2">
                  <span>{v.name} {v.priceDelta !== 0 && <span className="text-muted">({v.priceDelta > 0 ? "+" : ""}{formatMoney(v.priceDelta)})</span>}</span>
                  <form action={deleteVariant}><input type="hidden" name="id" value={v.id} /><button className="text-red-700 underline">Eliminar</button></form>
                </li>
              ))}
              {product.variants.length === 0 && <li className="text-muted">Sin variantes.</li>}
            </ul>
            <form action={addVariant} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="productId" value={product.id} />
              <input name="name" required placeholder="Nombre (ej. Azul / 12 oz)" className="field !w-56" aria-label="Nombre de la variante" />
              <input name="priceDelta" type="number" placeholder="+ precio" className="field !w-32" aria-label="Diferencia de precio" />
              <button className="btn btn-ghost">Agregar</button>
            </form>
          </section>

          <section className="card mt-6 p-5">
            <h2 className="font-display text-lg font-bold">Opciones de personalización</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {product.options.map((o) => (
                <li key={o.id} className="flex items-center justify-between border-b border-line pb-2">
                  <span><b>{o.label}</b> <span className="text-muted">({o.type}{o.required ? ", obligatorio" : ""}) · clave: {o.key}</span></span>
                  <form action={deleteOption}><input type="hidden" name="id" value={o.id} /><button className="text-red-700 underline">Eliminar</button></form>
                </li>
              ))}
              {product.options.length === 0 && <li className="text-muted">Sin opciones: el producto no es personalizable.</li>}
            </ul>
            <form action={addOption} className="mt-4 grid gap-2 sm:grid-cols-3">
              <input type="hidden" name="productId" value={product.id} />
              <input name="label" required placeholder="Etiqueta (ej. Nombre)" className="field" aria-label="Etiqueta" />
              <input name="key" required placeholder="clave (ej. nombre)" className="field" aria-label="Clave" />
              <select name="type" className="field" aria-label="Tipo"><option value="TEXT">Texto</option><option value="IMAGE">Imagen</option><option value="SELECT">Lista</option><option value="COLOR">Color</option></select>
              <input name="maxLength" type="number" placeholder="Texto: máx. caracteres" className="field" aria-label="Máximo de caracteres" />
              <input name="minWidth" type="number" placeholder="Imagen: ancho mín. px" className="field" aria-label="Ancho mínimo" />
              <input name="minHeight" type="number" placeholder="Imagen: alto mín. px" className="field" aria-label="Alto mínimo" />
              <input name="choices" placeholder="Lista/Color: Rojo, Azul, …" className="field sm:col-span-2" aria-label="Opciones separadas por coma" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="required" /> Obligatorio</label>
              <div className="sm:col-span-3"><button className="btn btn-ghost">Agregar opción</button></div>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
