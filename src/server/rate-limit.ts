import { db } from "@/lib/db";

/**
 * Límites de uso con contadores en la BASE DE DATOS (tabla RateBucket).
 *
 * Hostinger puede correr la app en varios procesos y reiniciarla cuando está inactiva, por lo que un contador
 * en memoria no sirve: cada proceso tendría el suyo. En la base todos comparten el mismo contador y no se pierde
 * al reiniciar. El incremento es atómico (INSERT … ON DUPLICATE KEY UPDATE).
 *
 * Usa ventanas fijas: el límite se cuenta por tramos de `windowMs`. Si la base falla, se deja pasar (no se
 * rompe la tienda por un contador) y el error queda en el log.
 */

const bucketStart = (now: number, windowMs: number) => Math.floor(now / windowMs) * windowMs;
let lastPurge = 0;

function purgeExpired(now: number) {
  if (now - lastPurge < 10 * 60_000) return;
  lastPurge = now;
  void db.rateBucket.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }).catch(() => undefined);
}

async function bump(key: string, windowMs: number, now: number): Promise<number> {
  const start = BigInt(bucketStart(now, windowMs));
  const expires = new Date(Number(start) + 2 * windowMs);
  // Dentro de UNA transacción (misma conexión): LAST_INSERT_ID(expr) devuelve el contador de ESTA llamada,
  // no el total que dejen otras llamadas simultáneas. Así cada intento sabe exactamente su número.
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`INSERT INTO RateBucket (bucketKey, windowStart, hits, expiresAt) VALUES (${key}, ${start}, LAST_INSERT_ID(1), ${expires}) ON DUPLICATE KEY UPDATE hits = LAST_INSERT_ID(hits + 1)`;
    const rows = await tx.$queryRaw<{ n: number | bigint }[]>`SELECT LAST_INSERT_ID() AS n`;
    return Number(rows[0]?.n ?? 0);
  });
}

async function current(key: string, windowMs: number, now: number): Promise<number> {
  const rows = await db.$queryRaw<{ hits: number | bigint }[]>`SELECT hits FROM RateBucket WHERE bucketKey = ${key} AND windowStart = ${BigInt(bucketStart(now, windowMs))}`;
  return Number(rows[0]?.hits ?? 0);
}

const failOpen = (where: string, err: unknown) =>
  console.error(`[rate-limit] ${where}: ${err instanceof Error ? err.message : err}`);

/** Cuenta un intento y dice si cabe dentro del límite. */
export async function allow(key: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  try {
    purgeExpired(now);
    return (await bump(key.slice(0, 190), windowMs, now)) <= limit;
  } catch (err) {
    failOpen("allow", err);
    return true;
  }
}

/** ¿Ya alcanzó el límite? No cuenta un intento nuevo (sirve para contar sólo fallos). */
export async function isLimited(key: string, limit: number, windowMs: number, now = Date.now()): Promise<boolean> {
  try {
    return (await current(key.slice(0, 190), windowMs, now)) >= limit;
  } catch (err) {
    failOpen("isLimited", err);
    return false;
  }
}

/** Registra un intento (p. ej. una contraseña incorrecta). */
export async function record(key: string, windowMs: number, now = Date.now()): Promise<void> {
  try {
    purgeExpired(now);
    await bump(key.slice(0, 190), windowMs, now);
  } catch (err) {
    failOpen("record", err);
  }
}

export async function resetKey(key: string): Promise<void> {
  try {
    await db.rateBucket.deleteMany({ where: { bucketKey: key.slice(0, 190) } });
  } catch (err) {
    failOpen("resetKey", err);
  }
}
