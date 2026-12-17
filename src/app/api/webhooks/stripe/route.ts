import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { CURRENCY } from "@/lib/config";
import { decideStripePayment } from "@/lib/stripe-amount";
import { getStripe } from "@/server/stripe";

export const runtime = "nodejs";

/**
 * Webhook de Stripe. Es la ÚNICA fuente de verdad del pago: la redirección del navegador
 * a `success_url` no marca nada como pagado. Es idempotente (Stripe reintenta entregas).
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "No configurado" }, { status: 400 });

  const raw = await req.text(); // el cuerpo sin parsear es necesario para verificar la firma
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(raw, signature, secret);
  } catch {
    return NextResponse.json({ error: "Firma inválida" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const number = Number(session.metadata?.orderNumber);
    const order = Number.isInteger(number) ? await db.order.findUnique({ where: { number } }) : null;
    const decision = decideStripePayment(
      { payment_status: session.payment_status, amount_total: session.amount_total, currency: session.currency, metadata: session.metadata },
      order,
      CURRENCY,
    );

    if (decision.action === "mark_paid") {
      // updateMany con el estado en el WHERE evita doble procesamiento si llegan eventos repetidos o concurrentes.
      await db.order.updateMany({
        where: { number, status: "PENDING_PAYMENT" },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paymentProvider: "stripe",
          paymentRef: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
        },
      });
    } else if (decision.action === "mismatch") {
      // 200 para que Stripe no reintente indefinidamente; queda registrado para revisión manual.
      console.error(`[stripe] pago inconsistente en evento ${event.id}: ${decision.reason}`);
    }
  }

  return NextResponse.json({ received: true });
}
