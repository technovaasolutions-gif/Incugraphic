import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/config";
import { isValidFlowToken, type FlowOutcome } from "@/lib/flow";
import { ipFromHeaders } from "@/server/client-ip";
import { isFlowConfigured, settleFlowToken } from "@/server/flow";
import { allow } from "@/server/rate-limit";

export const runtime = "nodejs";

const PAGO: Record<FlowOutcome, string> = { paid: "ok", pending: "pendiente", rejected: "rechazado", cancelled: "cancelado", unknown: "error" };

/**
 * Regreso del cliente desde Flow (urlReturn). La documentación no fija si es GET o POST, por eso se aceptan ambos.
 * Aquí también se consulta el estado real a Flow, y luego se envía al cliente a la página de su pedido.
 */
async function handle(req: Request, token: unknown): Promise<Response> {
  const go = (path: string) => NextResponse.redirect(new URL(path, SITE_URL), 303);
  if (!(await allow(`flowreturn:${ipFromHeaders(req.headers)}`, 40, 10 * 60_000))) return go("/seguimiento");
  if (!isFlowConfigured() || !isValidFlowToken(token)) return go("/seguimiento");
  try {
    const { outcome, order } = await settleFlowToken(token);
    if (!order) return go("/seguimiento");
    const cred = order.accessToken ? `t=${encodeURIComponent(order.accessToken)}` : `e=${encodeURIComponent(order.customerEmail)}`;
    return go(`/pedido/${order.number}?${cred}&pago=${PAGO[outcome]}`);
  } catch (err) {
    console.error("[flow] regreso no procesable:", err instanceof Error ? err.message : err);
    return go("/seguimiento");
  }
}

export const GET = (req: Request) => handle(req, new URL(req.url).searchParams.get("token"));

export async function POST(req: Request) {
  let token: unknown = new URL(req.url).searchParams.get("token");
  try { token ||= (await req.formData()).get("token"); } catch { /* sin cuerpo */ }
  return handle(req, token);
}
