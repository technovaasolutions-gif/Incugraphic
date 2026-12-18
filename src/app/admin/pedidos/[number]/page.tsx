import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, nextStatuses, type OrderStatusValue } from "@/lib/order-status";
import { requireAdmin } from "@/server/admin-auth";
import { updateOrderStatus } from "@/server/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { ProofUploader } from "@/components/ProofUploader";

export const metadata: Metadata = { title: "Pedido", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminOrder({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin();
  const number = Number((await params).number);
  if (!Number.isInteger(number)) notFound();
  const order = await db.order.findUnique({ where: { number }, include: { items: { orderBy: { id: "asc" } } } });
  if (!order) notFound();

  const options = await db.personalizationOption.findMany({ where: { productId: { in: order.items.map((i) => i.productId) } } });
  const optMap = new Map(options.map((o) => [`${o.productId}:${o.key}`, o]));
  const next = nextStatuses(order.status as OrderStatusValue);

  return (
    <div>
      <AdminNav />
      <h1 className="font-display text-2xl font-extrabold">Pedido #{order.number}</h1>
      <p className="mt-1 text-sm text-muted">{order.createdAt.toLocaleString("es-CL")} · Pago: {order.paymentProvider}{order.paidAt ? ` · pagado ${order.paidAt.toLocaleDateString("es-CL")}` : ""}</p>

      <section className="card mt-4 flex flex-wrap items-center gap-3 p-4">
        <span className="font-semibold">{ORDER_STATUS_LABEL[order.status as OrderStatusValue]}</span>
        {next.map((s) => (
          <form key={s} action={updateOrderStatus}>
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="status" value={s} />
            <button className={`btn !py-1.5 ${s === "CANCELLED" ? "btn-ghost" : "btn-primary"}`}>→ {ORDER_STATUS_LABEL[s]}</button>
          </form>
        ))}
      </section>

      <section className="card mt-4 grid gap-1 p-4 text-sm sm:grid-cols-2">
        <p><b>Cliente:</b> {order.customerName}</p>
        <p><b>Correo:</b> {order.customerEmail}</p>
        <p><b>Teléfono:</b> {order.customerPhone}</p>
        <p><b>Envío:</b> {order.shippingZone}</p>
        <p className="sm:col-span-2"><b>Dirección:</b> {order.address}, {order.city}</p>
        {order.notes && <p className="sm:col-span-2"><b>Notas:</b> {order.notes}</p>}
      </section>

      <section className="mt-4 space-y-4">
        {order.items.map((it) => {
          const p = (it.personalization ?? {}) as Record<string, string>;
          return (
            <div key={it.id} className="card p-4">
              <div className="flex justify-between">
                <p className="font-semibold">{it.productName}{it.variantName ? ` — ${it.variantName}` : ""} × {it.quantity}</p>
                <p>{formatMoney(it.unitPrice * it.quantity)}</p>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {Object.entries(p).map(([k, v]) => {
                  const o = optMap.get(`${it.productId}:${k}`);
                  return (
                    <li key={k}>
                      <b>{o?.label ?? k}:</b>{" "}
                      {o?.type === "IMAGE" ? (
                        <a href={`/api/files/${v}`} download target="_blank" rel="noopener noreferrer" className="text-brand-dark underline">Descargar original</a>
                      ) : v}
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 border-t border-line pt-3 text-sm">
                <p><b>Prueba:</b> {it.proofStatus === "NONE" ? "sin enviar" : it.proofStatus === "PENDING" ? "esperando respuesta del cliente" : it.proofStatus === "APPROVED" ? "aprobada" : "cambios solicitados"}</p>
                {it.proofStatus === "CHANGES_REQUESTED" && <p className="mt-1 text-ink font-medium">Cliente: {it.proofNote}</p>}
                {it.proofUrl && <a href={it.proofUrl} target="_blank" rel="noopener noreferrer" className="text-brand-dark underline">Ver prueba enviada</a>}
                {(order.status === "IN_DESIGN" || order.status === "AWAITING_APPROVAL") && it.proofStatus !== "APPROVED" && <ProofUploader itemId={it.id} />}
              </div>
            </div>
          );
        })}
      </section>

      <p className="mt-4 text-right text-lg font-bold">Total: {formatMoney(order.total)}</p>
    </div>
  );
}
