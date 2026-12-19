import { db } from "@/lib/db";
import { deleteStoredFile } from "@/server/storage";

const HOUR = 60 * 60_000;
const ORPHAN_AFTER_MS = 48 * HOUR; // margen para que un cliente termine de comprar
const CART_AFTER_MS = 30 * 24 * HOUR;
let lastRun = 0;

/**
 * Borra carritos abandonados (30+ días) y archivos subidos que ya no usa nadie (48+ horas):
 * ni carrito, ni pedido, ni prueba, ni cotización, ni imagen de producto los referencian.
 * Se ejecuta a lo sumo cada 30 minutos, disparado por las subidas (el hosting no tiene tareas programadas).
 */
export async function maybeCleanup(now = Date.now()): Promise<{ uploads: number; carts: number } | null> {
  if (now - lastRun < 30 * 60_000) return null;
  lastRun = now;

  const carts = await db.cart.deleteMany({ where: { updatedAt: { lt: new Date(now - CART_AFTER_MS) } } });

  const used = new Set<string>();
  const addValues = (v: unknown) => {
    if (v && typeof v === "object") for (const x of Object.values(v)) if (typeof x === "string") used.add(x);
  };
  const fileIdIn = (url: string | null | undefined) => {
    const m = url?.match(/\/api\/files\/([0-9a-zA-Z-]+)/);
    if (m) used.add(m[1]);
  };
  const [cartItems, orderItems, quotes, products] = await Promise.all([
    db.cartItem.findMany({ select: { personalization: true } }),
    db.orderItem.findMany({ select: { personalization: true, proofUrl: true } }),
    db.quoteRequest.findMany({ select: { uploadIds: true } }),
    db.product.findMany({ select: { images: true } }),
  ]);
  cartItems.forEach((c) => addValues(c.personalization));
  orderItems.forEach((o) => { addValues(o.personalization); fileIdIn(o.proofUrl); });
  quotes.forEach((q) => Array.isArray(q.uploadIds) && q.uploadIds.forEach((u) => typeof u === "string" && used.add(u)));
  products.forEach((p) => Array.isArray(p.images) && p.images.forEach((i) => typeof i === "string" && fileIdIn(i)));

  const candidates = await db.upload.findMany({
    where: { createdAt: { lt: new Date(now - ORPHAN_AFTER_MS) } },
    select: { id: true, storageKey: true },
    take: 500,
  });
  let removed = 0;
  for (const u of candidates) {
    if (used.has(u.id)) continue;
    await db.upload.delete({ where: { id: u.id } }).catch(() => null);
    await deleteStoredFile(u.storageKey);
    removed++;
  }
  return { uploads: removed, carts: carts.count };
}
