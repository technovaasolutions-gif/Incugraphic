import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ipFromHeaders } from "@/server/client-ip";
import { allow, resetKey } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

// DIAGNÓSTICO TEMPORAL: se elimina una vez resuelto el problema de los límites en Hostinger.
// Sólo devuelve datos de la propia petición de quien consulta (sus cabeceras y su IP) y el estado del limitador.
const REVISION = "diag-1";
const PID_AT_START = Math.random().toString(36).slice(2, 8); // identifica el proceso de la app

export async function GET(req: Request) {
  let table = "ok";
  try {
    await db.rateBucket.count();
  } catch (e) {
    table = `error: ${(e instanceof Error ? e.message : String(e)).slice(0, 160)}`;
  }

  // Autoprueba del limitador: con límite 2, tres intentos deben dar [true, true, false].
  const key = `diag:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
  const selfTest: boolean[] = [];
  for (let i = 0; i < 3; i++) selfTest.push(await allow(key, 2, 60_000));
  await resetKey(key);

  const pick = (n: string) => req.headers.get(n) ?? null;
  return NextResponse.json(
    {
      revision: REVISION,
      process: PID_AT_START,
      rateLimitTable: table,
      rateLimitSelfTest: selfTest,
      clientIp: ipFromHeaders(req.headers),
      headers: { "x-forwarded-for": pick("x-forwarded-for"), "x-real-ip": pick("x-real-ip"), forwarded: pick("forwarded"), "true-client-ip": pick("true-client-ip"), "cf-connecting-ip": pick("cf-connecting-ip") },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
