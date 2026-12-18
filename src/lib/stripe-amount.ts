/** Monedas sin decimales según Stripe: el monto se envía tal cual. */
const ZERO_DECIMAL = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
]);

/**
 * Convierte un monto de la tienda a la unidad mínima de Stripe.
 * La tienda guarda enteros en la unidad principal (p. ej. pesos); Stripe espera centavos
 * para casi todas las monedas, incluida USD, y el monto tal cual para las de cero decimales (como CLP).
 */
export function toStripeAmount(amount: number, currency: string): number {
  return ZERO_DECIMAL.has(currency.toUpperCase()) ? amount : amount * 100;
}

export type PaidSession = {
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
};

export type OrderForPayment = { number: number; total: number; status: string };

export type PaymentDecision =
  | { action: "mark_paid" }
  | { action: "ignore"; reason: string }
  | { action: "mismatch"; reason: string };

/** Decide qué hacer con una sesión de Checkout recibida por webhook. Pura y testeada. */
export function decideStripePayment(
  session: PaidSession,
  order: OrderForPayment | null,
  currency: string,
): PaymentDecision {
  if (session.payment_status !== "paid") return { action: "ignore", reason: "pago aún no confirmado" };
  if (!order) return { action: "mismatch", reason: "pedido inexistente" };
  if (String(order.number) !== session.metadata?.orderNumber) return { action: "mismatch", reason: "número de pedido distinto" };
  if (session.currency?.toUpperCase() !== currency.toUpperCase()) return { action: "mismatch", reason: "moneda distinta" };
  if (session.amount_total !== toStripeAmount(order.total, currency)) return { action: "mismatch", reason: "monto distinto al del pedido" };
  if (order.status !== "PENDING_PAYMENT") return { action: "ignore", reason: "el pedido ya no está pendiente de pago" };
  return { action: "mark_paid" };
}
