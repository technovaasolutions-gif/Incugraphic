import { createHmac } from "node:crypto";

/**
 * Lógica pura de la integración con Flow (https://developers.flow.cl). Sin acceso a red ni a la base de datos.
 *
 * Firma (documentación oficial): todos los parámetros EXCEPTO `s`, ordenados alfabéticamente por nombre y
 * concatenados como nombre+valor sin separadores; se firma con HMAC-SHA256 (hex) usando la secretKey.
 */
export type FlowParams = Record<string, string | number>;

export const stringToSign = (params: FlowParams): string =>
  Object.keys(params)
    .filter((k) => k !== "s")
    .sort()
    .map((k) => `${k}${params[k]}`)
    .join("");

export const signFlowParams = (params: FlowParams, secretKey: string): string =>
  createHmac("sha256", secretKey).update(stringToSign(params)).digest("hex");

export type FlowEnv = "sandbox" | "production";
export const FLOW_URLS: Record<FlowEnv, string> = {
  sandbox: "https://sandbox.flow.cl/api",
  production: "https://www.flow.cl/api",
};

/** El `commerceOrder` es único por intento de pago: "<número de pedido>-<sufijo aleatorio>". */
export const makeCommerceOrder = (orderNumber: number, suffix: string) => `${orderNumber}-${suffix}`;

export function parseCommerceOrder(commerceOrder: unknown): number | null {
  const m = typeof commerceOrder === "string" ? commerceOrder.match(/^(\d{1,9})-[A-Za-z0-9]{1,16}$/) : null;
  return m ? Number(m[1]) : null;
}

/** Estados de /payment/getStatus según la documentación: 1 pendiente, 2 pagada, 3 rechazada, 4 anulada. */
export type FlowStatusResponse = { status: number; amount: number | string; currency: string; commerceOrder: string };
export type FlowOutcome = "paid" | "pending" | "rejected" | "cancelled" | "unknown";
export type FlowDecision =
  | { action: "mark_paid"; outcome: "paid" }
  | { action: "ignore"; outcome: FlowOutcome; reason: string }
  | { action: "mismatch"; outcome: "unknown"; reason: string };

/**
 * Decide qué hacer con la respuesta de getStatus. Sólo un estado "pagada" cuyo monto y moneda coinciden
 * EXACTAMENTE con el pedido guardado en la base de datos marca el pedido como pagado.
 */
export function decideFlowPayment(
  st: FlowStatusResponse,
  order: { number: number; total: number; status: string } | null,
  currency: string,
): FlowDecision {
  if (!order) return { action: "mismatch", outcome: "unknown", reason: "pedido inexistente" };
  if (parseCommerceOrder(st.commerceOrder) !== order.number) return { action: "mismatch", outcome: "unknown", reason: "número de pedido distinto" };
  switch (Number(st.status)) {
    case 1: return { action: "ignore", outcome: "pending", reason: "pago pendiente" };
    case 3: return { action: "ignore", outcome: "rejected", reason: "pago rechazado" };
    case 4: return { action: "ignore", outcome: "cancelled", reason: "pago anulado" };
    case 2: break;
    default: return { action: "ignore", outcome: "unknown", reason: `estado desconocido ${st.status}` };
  }
  if (String(st.currency).toUpperCase() !== currency.toUpperCase()) return { action: "mismatch", outcome: "unknown", reason: "moneda distinta" };
  if (Number(st.amount) !== order.total) return { action: "mismatch", outcome: "unknown", reason: "monto distinto al del pedido" };
  if (order.status !== "PENDING_PAYMENT") return { action: "ignore", outcome: "paid", reason: "el pedido ya no estaba pendiente de pago" };
  return { action: "mark_paid", outcome: "paid" };
}

/** Valida el token que llega por POST/GET antes de usarlo en una consulta. */
export const isValidFlowToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9]{8,80}$/.test(t);
