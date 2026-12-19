import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { allow, isLimited, record, resetKey } from "@/server/rate-limit";

// Prueba de integración: usa la base de datos real (en CI hay un MySQL con las migraciones aplicadas).
const run = `t${Date.now()}${Math.floor(Math.random() * 1e6)}`;
const key = (n: string) => `${run}:${n}`;

afterAll(async () => {
  await db.rateBucket.deleteMany({ where: { bucketKey: { startsWith: run } } });
  await db.$disconnect();
});

describe("límites de uso en base de datos", () => {
  it("allow corta al llegar al límite y se libera en la ventana siguiente", async () => {
    const k = key("allow"), t0 = 1_000_000_000_000;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await allow(k, 3, 60_000, t0 + i));
    expect(results).toEqual([true, true, true, false]);
    expect(await allow(k, 3, 60_000, t0 + 120_000)).toBe(true);
  });

  it("es atómico: 30 intentos simultáneos con límite 10 dejan pasar exactamente 10", async () => {
    const k = key("concurrent");
    const r = await Promise.all(Array.from({ length: 30 }, () => allow(k, 10, 60_000, 2_000_000_000_000)));
    expect(r.filter(Boolean).length).toBe(10);
  });

  it("isLimited + record cuentan sólo lo que se registra (fallos de login) y resetKey lo limpia", async () => {
    const k = key("fail"), t = 3_000_000_000_000;
    for (let i = 0; i < 4; i++) { expect(await isLimited(k, 5, 60_000, t)).toBe(false); await record(k, 60_000, t); }
    await record(k, 60_000, t);
    expect(await isLimited(k, 5, 60_000, t)).toBe(true);
    expect(await isLimited(k, 5, 60_000, t + 120_000)).toBe(false);
    await resetKey(k);
    expect(await isLimited(k, 1, 60_000, t)).toBe(false);
  });

  it("las claves distintas no se afectan entre sí", async () => {
    const a = key("a"), b = key("b"), t = 4_000_000_000_000;
    await allow(a, 1, 60_000, t); await allow(a, 1, 60_000, t);
    expect(await isLimited(a, 1, 60_000, t)).toBe(true);
    expect(await isLimited(b, 1, 60_000, t)).toBe(false);
  });
});
