"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { CURRENCY, SITE_NAME, SITE_URL } from "@/lib/config";
import { toStripeAmount } from "@/lib/stripe-amount";
import { decideOrderAccess } from "@/lib/order-access";
import { getClientIp } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";
import { getStripe, isStripeConfigured } from "@/server/stripe";
import { createFlowPayment, isFlowConfigured } from "@/server/flow";

const schema = z.object({
  orderNumber: z.coerce.number().int().positive(),
  token: z.string().max(100).optional(),
  email: z.string().trim().toLowerCase().max(200).optional(),
});

/** Crea una sesión de Stripe Checkout para un pedido pendiente y redirige al pago. */
export async function startCardPayment(formData: FormData) {
  const parsed = schema.safeParse({ orderNumber: formData.get("orderNumber"), token: formData.get("token") || undefined, email: formData.get("email") || undefined });
  if (!parsed.success || !isStripeConfigured()) redirect("/seguimiento");
  const { orderNumber, token, email } = parsed.data;

  const order = await db.order.findUnique({ where: { number: orderNumber }, include: { items: true } });
  if (!order || decideOrderAccess(order, { token, email }) !== "full") redirect("/seguimiento");
  // Las redirecciones internas son relativas; sólo las URLs que consume Stripe llevan el dominio completo.
  const local = `/pedido/${orderNumber}?${token && order.accessToken ? `t=${encodeURIComponent(token)}` : `e=${encodeURIComponent(order.customerEmail)}`}`;
  const back = `${SITE_URL}${local}`;
  if (!(await allow(`pay:${await getClientIp()}`, 10, 10 * 60_000))) redirect(`${local}&pago=error`);
  if (order.status !== "PENDING_PAYMENT") redirect(local);

  const description = order.items.map((i) => `${i.productName} × ${i.quantity}`).join(", ").slice(0, 500);
  let url: string | null = null;
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer_email: order.customerEmail,
      client_reference_id: String(order.number),
      // El importe se calcula siempre desde el pedido guardado en BD, nunca desde el navegador.
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY.toLowerCase(),
            unit_amount: toStripeAmount(order.total, CURRENCY),
            product_data: { name: `Pedido #${order.number} — ${SITE_NAME}`, description },
          },
        },
      ],
      metadata: { orderNumber: String(order.number) },
      payment_intent_data: { metadata: { orderNumber: String(order.number) } },
      success_url: `${back}&pago=ok`,
      cancel_url: `${back}&pago=cancelado`,
    });
    url = session.url;
  } catch (err) {
    console.error("[stripe] no se pudo crear la sesión de pago", err instanceof Error ? err.message : err);
  }
  redirect(url ?? `${local}&pago=error`);
}

/** Crea la orden de pago en Flow y lleva al cliente a su checkout (tarjetas, Webpay, Servipag y más). */
export async function startFlowPayment(formData: FormData) {
  const parsed = schema.safeParse({ orderNumber: formData.get("orderNumber"), token: formData.get("token") || undefined, email: formData.get("email") || undefined });
  if (!parsed.success || !isFlowConfigured()) redirect("/seguimiento");
  const { orderNumber, token, email } = parsed.data;

  const order = await db.order.findUnique({ where: { number: orderNumber } });
  if (!order || decideOrderAccess(order, { token, email }) !== "full") redirect("/seguimiento");
  const local = `/pedido/${orderNumber}?${token && order.accessToken ? `t=${encodeURIComponent(token)}` : `e=${encodeURIComponent(order.customerEmail)}`}`;
  if (!(await allow(`pay:${await getClientIp()}`, 10, 10 * 60_000))) redirect(`${local}&pago=error`);
  if (order.status !== "PENDING_PAYMENT") redirect(local);

  let target: string | null = null;
  try {
    const flow = await createFlowPayment({ number: order.number, total: order.total, customerEmail: order.customerEmail });
    target = flow.checkoutUrl;
    await db.order.update({ where: { id: order.id }, data: { paymentRef: String(flow.flowOrder) } });
  } catch (err) {
    console.error("[flow] no se pudo crear la orden de pago:", err instanceof Error ? err.message : err);
  }
  redirect(target ?? `${local}&pago=error`);
}
