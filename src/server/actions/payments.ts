"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { CURRENCY, SITE_NAME, SITE_URL } from "@/lib/config";
import { toStripeAmount } from "@/lib/stripe-amount";
import { getStripe, isStripeConfigured } from "@/server/stripe";

const schema = z.object({
  orderNumber: z.coerce.number().int().positive(),
  email: z.string().trim().toLowerCase(),
});

/** Crea una sesión de Stripe Checkout para un pedido pendiente y redirige al pago. */
export async function startCardPayment(formData: FormData) {
  const parsed = schema.safeParse({ orderNumber: formData.get("orderNumber"), email: formData.get("email") });
  if (!parsed.success || !isStripeConfigured()) redirect("/seguimiento");
  const { orderNumber, email } = parsed.data;

  const order = await db.order.findUnique({ where: { number: orderNumber }, include: { items: true } });
  // Las redirecciones internas son relativas; sólo las URLs que consume Stripe llevan el dominio completo.
  const local = `/pedido/${orderNumber}?e=${encodeURIComponent(email)}`;
  const back = `${SITE_URL}${local}`;
  if (!order || order.customerEmail !== email) redirect("/seguimiento");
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
