import { db } from "@/lib/db";
import { loadSampleCatalog } from "@/server/actions/admin";

/** Aviso con botón de carga inicial. Sólo aparece mientras la tienda no tiene categorías ni productos. */
export async function EmptyCatalogNotice() {
  const [categories, products] = await Promise.all([db.category.count(), db.product.count()]);
  if (categories > 0 || products > 0) return null;
  return (
    <section className="card mb-6 border-2 border-ink p-5" aria-labelledby="vacia">
      <h2 id="vacia" className="font-display text-lg font-bold">Tu tienda está vacía</h2>
      <p className="mt-1 text-sm text-muted">
        Carga un catálogo de ejemplo (5 categorías, 9 productos con opciones de personalización, 3 zonas de envío y un cupón de bienvenida) para
        empezar. Después cambias nombres, precios y textos por los tuyos desde <b>Productos</b> y <b>Configuración</b>.
      </p>
      <form action={loadSampleCatalog} className="mt-4">
        <button className="btn btn-primary">Cargar catálogo de ejemplo</button>
      </form>
    </section>
  );
}
