import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ipFromHeaders } from "@/server/client-ip";
import { isAdmin } from "@/server/admin-auth";
import { flowEnv, isFlowConfigured, siteUrlProblem } from "@/server/flow";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico de despliegue. Público: sólo "ok/revisar" y si la base responde.
 * Con sesión de administrador: además qué variables faltan, el catálogo y la IP que detecta la app
 * (sirve para comprobar que los límites de uso identifican bien a cada visitante). Nunca muestra secretos.
 */
export async function GET(req: Request) {
  const secret = process.env.SESSION_SECRET;
  const password = process.env.ADMIN_PASSWORD ?? "";
  const config = {
    sessionSecret: !secret ? "falta" : secret.length < 32 ? "demasiado corto (mínimo 32)" : "ok",
    adminPassword: !password ? "falta" : password.length < 12 ? "corta (se recomiendan 16 o más)" : "ok",
    siteUrl: !process.env.NEXT_PUBLIC_SITE_URL ? "falta" : isFlowConfigured() && siteUrlProblem() ? `PROBLEMA: ${siteUrlProblem()}` : "ok",
    flow: isFlowConfigured() ? `configurado (${flowEnv() === "sandbox" ? "ambiente de PRUEBAS" : "PRODUCCIÓN"})` : (process.env.FLOW_API_KEY || process.env.FLOW_SECRET_KEY ? "incompleto: faltan FLOW_API_KEY o FLOW_SECRET_KEY" : "no configurado"),
    stripe: process.env.STRIPE_SECRET_KEY ? (process.env.STRIPE_WEBHOOK_SECRET ? "ok" : "falta STRIPE_WEBHOOK_SECRET") : "no configurado (sólo pago manual)",
  };

  let database: "ok" | "error" = "ok";
  let catalog: { categories: number; products: number; shippingZones: number } | null = null;
  try {
    const [categories, products, shippingZones] = await Promise.all([db.category.count(), db.product.count(), db.shippingZone.count()]);
    catalog = { categories, products, shippingZones };
  } catch (err) {
    database = "error";
    console.error("[health] error de base de datos", err instanceof Error ? err.message : err);
  }

  const healthy = database === "ok" && config.sessionSecret === "ok" && config.adminPassword !== "falta";
  const body: Record<string, unknown> = { status: healthy ? "ok" : "revisar", database };
  if (await isAdmin()) {
    // Cabeceras que pueden traer la IP del visitante, tal como las recibe la app (para elegir CLIENT_IP_HEADER).
    const ipHeaders: Record<string, string> = {};
    for (const name of ["x-forwarded-for", "x-real-ip", "forwarded", "true-client-ip", "cf-connecting-ip", "x-client-ip", "x-forwarded-host"]) {
      const v = req.headers.get(name);
      if (v) ipHeaders[name] = v.slice(0, 200);
    }
    Object.assign(body, { catalog, config, clientIp: ipFromHeaders(req.headers), ipHeaders });
  }
  return NextResponse.json(body, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
