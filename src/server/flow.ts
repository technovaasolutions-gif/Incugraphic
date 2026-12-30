import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { CURRENCY, SITE_NAME, SITE_URL } from "@/lib/config";
import {
  FLOW_URLS, decideFlowPayment, makeCommerceOrder, signFlowParams,
  type FlowEnv, type FlowOutcome, type FlowParams, type FlowStatusResponse,
} from "@/lib/flow";

export const isFlowConfigured = () => Boolean(process.env.FLOW_API_KEY && process.env.FLOW_SECRET_KEY);
/** Hasta que se defina FLOW_ENV=production se usa el ambiente de pruebas (no se cobra dinero real). */
export const flowEnv = (): FlowEnv => (process.env.FLOW_ENV === "production" ? "production" : "sandbox");
const apiUrl = () => process.env.FLOW_API_URL || FLOW_URLS[flowEnv()];

export class FlowError extends Error {
  constructor(message: string, readonly code?: number, readonly httpStatus?: number, readonly transient = false) {
    super(message);
  }
}

/** Llamada firmada a la API de Flow. Los errores de red o 5xx son transitorios (conviene reintentar). */
async function flowCall<T>(method: "GET" | "POST", path: string, params: FlowParams): Promise<T> {
  const apiKey = process.env.FLOW_API_KEY, secret = process.env.FLOW_SECRET_KEY;
  if (!apiKey || !secret) throw new FlowError("Flow no está configurado");
  const signed: FlowParams = { ...params, apiKey };
  const body = new URLSearchParams(Object.entries({ ...signed, s: signFlowParams(signed, secret) }).map(([k, v]) => [k, String(v)]));

  let res: Response;
  try {
    res = method === "GET"
      ? await fetch(`${apiUrl()}${path}?${body}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" })
      : await fetch(`${apiUrl()}${path}`, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  } catch {
    throw new FlowError("No se pudo conectar con Flow", undefined, undefined, true);
  }
  const json = (await res.json().catch(() => null)) as (T & { code?: number; message?: string }) | null;
  if (!res.ok || !json) {
    throw new FlowError(json?.message ?? `Flow respondió ${res.status}`, json?.code, res.status, res.status >= 500);
  }
  return json;
}

/** Flow rechaza (403) las direcciones de regreso que no sean públicas con https; se avisa antes con un mensaje claro. */
export function siteUrlProblem(site = SITE_URL): string | null {
  try {
    const u = new URL(site);
    if (u.protocol !== "https:" || ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(u.hostname)) {
      return "NEXT_PUBLIC_SITE_URL debe ser la dirección pública de la tienda con https (Flow rechaza localhost y http)";
    }
    return null;
  } catch {
    return "NEXT_PUBLIC_SITE_URL no es una dirección válida";
  }
}

export type FlowOrderInput = { number: number; total: number; customerEmail: string };

/** Crea la orden de pago en Flow. Devuelve la dirección de su checkout (url + "?token=" + token). */
export async function createFlowPayment(order: FlowOrderInput): Promise<{ checkoutUrl: string; flowOrder: number }> {
  const problem = process.env.FLOW_API_URL ? null : siteUrlProblem();
  if (problem) throw new FlowError(problem);
  const res = await flowCall<{ url: string; token: string; flowOrder: number }>("POST", "/payment/create", {
    commerceOrder: makeCommerceOrder(order.number, randomBytes(4).toString("hex")), // único por intento
    subject: `Pedido #${order.number} - ${SITE_NAME}`,
    currency: CURRENCY,
    amount: order.total, // siempre el total guardado en la base, nunca un valor del navegador
    email: order.customerEmail,
    paymentMethod: 9, // todos los medios de pago contratados
    urlConfirmation: `${SITE_URL}/api/webhooks/flow`,
    urlReturn: `${SITE_URL}/api/flow/return`,
    timeout: 86_400, // la orden de pago vence a las 24 h
  });
  const target = new URL(res.url);
  // Protección: sólo se redirige a Flow (salvo que se haya fijado FLOW_API_URL a propósito, p. ej. en pruebas).
  if (!process.env.FLOW_API_URL && !(target.protocol === "https:" && target.hostname.endsWith("flow.cl"))) {
    throw new FlowError("Flow devolvió una dirección de pago inesperada");
  }
  return { checkoutUrl: `${res.url}?token=${encodeURIComponent(res.token)}`, flowOrder: res.flowOrder };
}

export type FlowStatus = FlowStatusResponse & { flowOrder?: number };
export const getFlowStatus = (token: string) => flowCall<FlowStatus>("GET", "/payment/getStatus", { token });

export type Settled = { outcome: FlowOutcome; order: { number: number; accessToken: string | null; customerEmail: string } | null };

/**
 * Consulta a Flow el estado real de un pago (llamada firmada servidor a servidor) y, si está pagado y coincide con
 * el pedido, lo marca como pagado. Es idempotente. Lo usan la confirmación (webhook) y la página de regreso:
 * ninguna decisión depende de lo que diga el navegador.
 */
export async function settleFlowToken(token: string): Promise<Settled> {
  const st = await getFlowStatus(token);
  const number = Number(String(st.commerceOrder).split("-")[0]);
  const order = Number.isInteger(number) && number > 0
    ? await db.order.findUnique({ where: { number }, select: { number: true, total: true, status: true, accessToken: true, customerEmail: true } })
    : null;
  const decision = decideFlowPayment(st, order, CURRENCY);

  if (decision.action === "mark_paid") {
    // El estado va en el WHERE: si llegan confirmaciones repetidas o simultáneas, sólo una actualiza.
    await db.order.updateMany({
      where: { number: order!.number, status: "PENDING_PAYMENT" },
      data: { status: "PAID", paidAt: new Date(), paymentProvider: "flow", paymentRef: String(st.flowOrder ?? token) },
    });
  } else if (decision.action === "mismatch") {
    console.error(`[flow] pago inconsistente (commerceOrder ${st.commerceOrder}): ${decision.reason}`);
  } else if (decision.outcome === "paid" && order && order.status === "CANCELLED") {
    console.error(`[flow] el pedido #${order.number} está CANCELADO pero Flow lo registra como pagado: requiere revisión manual`);
  }
  return { outcome: decision.outcome, order: order ? { number: order.number, accessToken: order.accessToken, customerEmail: order.customerEmail } : null };
}
