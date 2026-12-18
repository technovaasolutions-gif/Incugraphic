import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderStatusValue } from "@/lib/order-status";
import { requireAdmin } from "@/server/admin-auth";
import { AdminNav } from "@/components/AdminNav";
import { EmptyCatalogNotice } from "@/components/EmptyCatalogNotice";

export const metadata: Metadata = { title: "Pedidos", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  await requireAdmin();
  const estado = (await searchParams).estado;
  const status = ORDER_STATUSES.find((s) => s === estado);
  const orders = await db.order.findMany({
    where: status ? { status } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { _count: { select: { items: true } } },
  });

  return (
    <div>
      <AdminNav />
      <EmptyCatalogNotice />
      <h1 className="font-display text-2xl font-extrabold">Pedidos</h1>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <Link href="/admin" className={`btn btn-ghost !px-3 !py-1 ${!status ? "!border-ink" : ""}`}>Todos</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/admin?estado=${s}`} className={`btn btn-ghost !px-3 !py-1 ${status === s ? "!border-ink" : ""}`}>
            {ORDER_STATUS_LABEL[s]}
          </Link>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-muted"><tr><th className="py-2">#</th><th>Cliente</th><th>Estado</th><th>Ítems</th><th className="text-right">Total</th><th className="pl-6">Fecha</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-line">
                <td className="py-2"><Link className="font-semibold text-brand-dark underline" href={`/admin/pedidos/${o.number}`}>#{o.number}</Link></td>
                <td>{o.customerName}</td>
                <td>{ORDER_STATUS_LABEL[o.status as OrderStatusValue]}</td>
                <td>{o._count.items}</td>
                <td className="text-right">{formatMoney(o.total)}</td>
                <td className="pl-6">{o.createdAt.toLocaleDateString("es-CL")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && <p className="py-6 text-muted">No hay pedidos.</p>}
      </div>
    </div>
  );
}
