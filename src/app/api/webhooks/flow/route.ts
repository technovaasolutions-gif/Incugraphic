import { NextResponse } from "next/server";
import { isValidFlowToken } from "@/lib/flow";
import { ipFromHeaders } from "@/server/client-ip";
import { FlowError, isFlowConfigured, settleFlowToken } from "@/server/flow";
import { allow } from "@/server/rate-limit";

export const runtime = "nodejs";

/**
 * Confirmación de pago de Flow: llega un POST con `token`. No se confía en nada de la petición salvo el token:
 * el estado real se consulta a Flow con una llamada firmada. Responde 200 cuando se procesó (o no hay nada
 * que hacer) y 502 sólo si Flow no pudo consultarse, para que se pueda reintentar.
 */
export async function POST(req: Request) {
  if (!(await allow(`flowhook:${ipFromHeaders(req.headers)}`, 300, 10 * 60_000))) return new Response("Demasiadas solicitudes", { status: 429 });
  if (!isFlowConfigured()) return NextResponse.json({ error: "No configurado" }, { status: 503 });

  let token: unknown = null;
  try {
    token = (req.headers.get("content-type") ?? "").includes("application/json") ? (await req.json()).token : (await req.formData()).get("token");
  } catch { /* cuerpo ilegible */ }
  if (!isValidFlowToken(token)) return NextResponse.json({ error: "Token inválido" }, { status: 400 });

  try {
    await settleFlowToken(token);
  } catch (err) {
    if (err instanceof FlowError && err.transient) return NextResponse.json({ error: "No se pudo consultar a Flow" }, { status: 502 });
    console.error("[flow] confirmación no procesable:", err instanceof Error ? err.message : err); // p. ej. token desconocido
  }
  return new Response("OK", { status: 200 });
}
