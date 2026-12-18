import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico de despliegue: estado de la base y de la configuración, SIN exponer valores secretos.
 * Sirve para detectar rápido variables de entorno faltantes o mal puestas.
 */
export async function GET() {
  const secret = process.env.SESSION_SECRET;
  const config = {
    sessionSecret: !secret ? "falta" : secret.length < 32 ? "demasiado corto (mínimo 32)" : "ok",
    adminPassword: process.env.ADMIN_PASSWORD ? "ok" : "falta",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ? "ok" : "falta",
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

  const healthy = database === "ok" && config.sessionSecret === "ok" && config.adminPassword === "ok";
  return NextResponse.json({ status: healthy ? "ok" : "revisar", database, catalog, config }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
