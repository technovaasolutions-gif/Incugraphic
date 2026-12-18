import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/admin-auth";
import { AdminNav } from "@/components/AdminNav";
import { EmptyCatalogNotice } from "@/components/EmptyCatalogNotice";

export const metadata: Metadata = { title: "Productos", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminProducts() {
  await requireAdmin();
  const products = await db.product.findMany({ include: { category: true }, orderBy: [{ categoryId: "asc" }, { name: "asc" }] });
  return (
    <div>
      <AdminNav />
      <EmptyCatalogNotice />
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold">Productos</h1>
        <Link href="/admin/productos/nuevo" className="btn btn-primary">Nuevo producto</Link>
      </div>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-muted"><tr><th className="py-2">Producto</th><th>Categoría</th><th>Precio base</th><th>Estado</th></tr></thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-t border-line">
              <td className="py-2"><Link href={`/admin/productos/${p.id}`} className="font-semibold text-brand-dark underline">{p.name}</Link></td>
              <td>{p.category.name}</td>
              <td>{p.quoteOnly ? "Cotización" : formatMoney(p.basePrice)}</td>
              <td>{p.active ? "Activo" : "Oculto"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
