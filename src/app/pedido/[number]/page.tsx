import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, type OrderStatusValue } from "@/lib/order-status";
import { paymentProvider } from "@/server/payments";
import { respondToProof } from "@/server/actions/orders";
import { startCardPayment, startFlowPayment } from "@/server/actions/payments";
import { flowEnv, isFlowConfigured } from "@/server/flow";
import { isStripeConfigured } from "@/server/stripe";
import { WHATSAPP_NUMBER } from "@/lib/config";
import { decideOrderAccess } from "@/lib/order-access";
import { getClientIp } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ number: string }>; searchParams: Promise<{ e?: string; t?: string; pago?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const number = Number((await params).number);
  const sp = await searchParams;
  const email = (sp.e ?? "").trim().toLowerCase().slice(0, 200);
  const token = (sp.t ?? "").trim().slice(0, 100);
  if (!Number.isInteger(number) || number <= 0) notFound();

  const notFoundView = (title: string, text: string) => (
    <div className="mx-auto max-w-md py-10 text-center">
      <h1 className="font-display text-2xl font-extrabold">{title}</h1>
      <p className="mt-2 text-muted">{text}</p>
      <Link href="/seguimiento" className="btn btn-primary mt-5">Buscar de nuevo</Link>
    </div>
  );
  // Frena a quien recorre números de pedido probando correos.
  if (!(await allow(`lookup:${await getClientIp()}`, 40, 10 * 60_000))) {
    return notFoundView("Demasiadas consultas", "Espera unos minutos antes de volver a intentarlo.");
  }

  const order = await db.order.findUnique({ where: { number }, include: { items: { orderBy: { id: "asc" } } } });
  // Mismo mensaje exista o no el pedido: no se revela qué números existen.
  const access = order ? decideOrderAccess(order, { token, email }) : "none";
  if (!order || access === "none") {
    return notFoundView("No encontramos ese pedido", "Verifica el número y el correo, o usa el enlace privado que recibiste al comprar.");
  }
  const full = access === "full";
  // Credencial que viaja en los formularios: el token si lo hay; si no (pedidos antiguos), el correo.
  const cred = token && order.accessToken ? <input type="hidden" name="token" value={token} /> : <input type="hidden" name="email" value={order.customerEmail} />;

  const pay = paymentProvider.instructions({ number: order.number, total: order.total });
  const personalizationLabels = new Map(
    (await db.personalizationOption.findMany({ where: { productId: { in: order.items.map((i) => i.productId) } } })).map((o) => [`${o.productId}:${o.key}`, o]),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm text-muted">Pedido</p>
        <h1 className="font-display text-3xl font-extrabold">#{order.number}</h1>
        <p className="mt-2 inline-block rounded-full bg-sun/50 px-3 py-1 text-sm font-semibold">
          {ORDER_STATUS_LABEL[order.status as OrderStatusValue]}
        </p>
      </div>

      {full && order.accessToken && (
        <p className="card p-4 text-sm" role="note">
          <b>Guarda esta página</b> (ponla en favoritos o copia el enlace): es tu acceso privado a este pedido y no se puede recuperar solo con tu correo.
        </p>
      )}
      {!full && (
        <p className="card p-4 text-sm" role="note">
          Esta vista sólo muestra el estado de tu pedido. Para ver tu diseño y aprobar pruebas usa el <b>enlace privado</b> que recibiste al hacer la compra.
        </p>
      )}

      {sp.pago === "ok" && order.status === "PENDING_PAYMENT" && (
        <p className="card border-teal/50 p-4 text-sm" role="status">
          Recibimos tu pago y lo estamos confirmando. Recarga esta página en unos segundos.
        </p>
      )}
      {sp.pago === "cancelado" && order.status === "PENDING_PAYMENT" && (
        <p className="card border-ink p-4 text-sm" role="status">Cancelaste el pago. Puedes intentarlo de nuevo cuando quieras.</p>
      )}
      {sp.pago === "pendiente" && order.status === "PENDING_PAYMENT" && (
        <p className="card p-4 text-sm" role="status">Tu pago aún no está confirmado. Si ya pagaste, puede tardar unos minutos: recarga esta página en un rato.</p>
      )}
      {sp.pago === "rechazado" && order.status === "PENDING_PAYMENT" && (
        <p className="err" role="alert">El pago fue rechazado. Puedes intentarlo de nuevo con otro medio de pago.</p>
      )}
      {sp.pago === "error" && order.status === "PENDING_PAYMENT" && (
        <p className="err" role="alert">No pudimos iniciar o confirmar el pago en línea. Intenta de nuevo o paga por transferencia.</p>
      )}

      {full && order.status === "PENDING_PAYMENT" && (
        <section className="card border-brand/40 p-5">
          <h2 className="font-display font-bold">{pay.title}</h2>
          <p className="mt-1 text-lg font-semibold">Total a pagar: {formatMoney(order.total)}</p>
          {isFlowConfigured() && (
            <form action={startFlowPayment} className="mt-3">
              <input type="hidden" name="orderNumber" value={order.number} />
              {cred}
              <button className="btn btn-primary">Pagar en línea (tarjetas, Webpay y más)</button>
              {flowEnv() === "sandbox" && (
                <p className="mt-2 text-xs text-muted" role="note">Modo de pruebas de Flow: no se cobra dinero real.</p>
              )}
            </form>
          )}
          {isStripeConfigured() && (
            <form action={startCardPayment} className="mt-3">
              <input type="hidden" name="orderNumber" value={order.number} />
              {cred}
              <button className="btn btn-primary">Pagar con tarjeta</button>
            </form>
          )}
          <p className="mt-4 text-sm font-semibold">{isStripeConfigured() || isFlowConfigured() ? "O paga por transferencia" : "Instrucciones de pago"}</p>
          {pay.lines.map((l) => <p key={l} className="mt-1 text-sm text-muted">{l}</p>)}
          {WHATSAPP_NUMBER && (
            <a className="btn btn-ghost mt-3" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola, quiero pagar mi pedido #${order.number}`)}`}>
              Pagar por WhatsApp
            </a>
          )}
        </section>
      )}

      <section className="space-y-4">
        {order.items.map((it) => {
          const p = (it.personalization ?? {}) as Record<string, string>;
          return (
            <div key={it.id} className="card p-4">
              <div className="flex justify-between gap-4">
                <div>
                  <p className="font-semibold">{it.productName} × {it.quantity}</p>
                  {it.variantName && <p className="text-sm text-muted">{it.variantName}</p>}
                  {full && <ul className="mt-1 text-sm text-muted">
                    {Object.entries(p).map(([k, v]) => {
                      const opt = personalizationLabels.get(`${it.productId}:${k}`);
                      return <li key={k}>{opt?.label ?? k}: {opt?.type === "IMAGE" ? "imagen adjunta" : v}</li>;
                    })}
                  </ul>}
                </div>
                <p className="font-semibold">{formatMoney(it.unitPrice * it.quantity)}</p>
              </div>

              {full && it.proofUrl && (
                <div className="mt-4 border-t border-line pt-4">
                  <p className="text-sm font-semibold">Prueba de diseño</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.proofUrl} alt="Prueba de diseño" className="mt-2 max-h-72 rounded-xl border border-line" />
                  {it.proofStatus === "PENDING" && (
                    <div className="mt-3 space-y-3">
                      <form action={respondToProof}>
                        <input type="hidden" name="orderNumber" value={order.number} />
                        {cred}
                        <input type="hidden" name="itemId" value={it.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <button className="btn btn-primary">Aprobar y producir</button>
                      </form>
                      <form action={respondToProof} className="space-y-2">
                        <input type="hidden" name="orderNumber" value={order.number} />
                        {cred}
                        <input type="hidden" name="itemId" value={it.id} />
                        <input type="hidden" name="decision" value="CHANGES_REQUESTED" />
                        <label htmlFor={`n-${it.id}`} className="label">¿Qué quieres cambiar?</label>
                        <textarea id={`n-${it.id}`} name="note" required maxLength={500} rows={2} className="field" />
                        <button className="btn btn-ghost">Pedir cambios</button>
                      </form>
                    </div>
                  )}
                  {it.proofStatus === "APPROVED" && <p className="mt-2 text-sm text-teal">✓ Aprobada</p>}
                  {it.proofStatus === "CHANGES_REQUESTED" && <p className="mt-2 text-sm text-ink font-medium">Pediste cambios: {it.proofNote}</p>}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="card space-y-1 p-5 text-sm">
        <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(order.subtotal)}</span></div>
        {order.discount > 0 && <div className="flex justify-between"><span>Descuento ({order.couponCode})</span><span>−{formatMoney(order.discount)}</span></div>}
        <div className="flex justify-between"><span>Envío ({order.shippingZone})</span><span>{order.shippingCost === 0 ? "Gratis" : formatMoney(order.shippingCost)}</span></div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>Total</span><span>{formatMoney(order.total)}</span></div>
      </section>
    </div>
  );
}
