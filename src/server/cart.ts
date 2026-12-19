import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { unitPrice } from "@/lib/pricing";

const CART_COOKIE = "incu_cart";

export async function getCartId(create: boolean): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(CART_COOKIE)?.value;
  if (existing && (await db.cart.findUnique({ where: { id: existing }, select: { id: true } }))) {
    return existing;
  }
  if (!create) return null;
  const cart = await db.cart.create({ data: {} });
  jar.set(CART_COOKIE, cart.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return cart.id;
}

export async function clearCartCookie() {
  (await cookies()).delete(CART_COOKIE);
}

export type CartLine = {
  id: string;
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  variantName: string | null;
  unitPrice: number;
  quantity: number;
  personalization: Record<string, string>;
  options: { key: string; label: string; type: string }[];
};

/** Carga el carrito con precios actuales del catálogo (nunca se confía en precios guardados por el cliente). */
export async function loadCart(): Promise<CartLine[]> {
  const id = await getCartId(false);
  if (!id) return [];
  const items = await db.cartItem.findMany({ where: { cartId: id }, orderBy: { id: "asc" } });
  if (items.length === 0) return [];

  const products = await db.product.findMany({
    where: { id: { in: items.map((i) => i.productId) } },
    include: { variants: true, options: { orderBy: { sortOrder: "asc" } } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: CartLine[] = [];
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product || !product.active || product.quoteOnly) continue;
    const variant = item.variantId ? product.variants.find((v) => v.id === item.variantId) : undefined;
    lines.push({
      id: item.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: asStringArray(product.images)[0] ?? null,
      variantName: variant?.name ?? null,
      unitPrice: unitPrice(product.basePrice, variant?.priceDelta ?? 0),
      quantity: item.quantity,
      personalization: (item.personalization ?? {}) as Record<string, string>,
      options: product.options.map((o) => ({ key: o.key, label: o.label, type: o.type })),
    });
  }
  return lines;
}
