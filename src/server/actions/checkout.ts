"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { orderTotals } from "@/lib/pricing";
import { validatePersonalization, type OptionDef, type OptionType } from "@/lib/personalization";
import { clearCartCookie, getCartId } from "@/server/cart";
import { paymentProvider } from "@/server/payments";
import { newAccessToken } from "@/lib/order-access";
import { getClientIp } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";

export type CheckoutState = { error?: string; fieldErrors?: Record<string, string> } | null;

const schema = z.object({
  customerName: z.string().trim().min(2, "Escribe tu nombre").max(120),
  customerEmail: z.string().trim().toLowerCase().pipe(z.email("Correo no válido")),
  customerPhone: z.string().trim().min(7, "Teléfono no válido").max(30),
  address: z.string().trim().min(5, "Escribe tu dirección").max(250),
  city: z.string().trim().min(2, "Escribe tu ciudad").max(80),
  zoneId: z.string().min(1, "Elige una zona de envío"),
  couponCode: z.string().trim().toUpperCase().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  // Campo trampa: las personas no lo ven ni lo llenan; los robots sí.
  if (String(formData.get("website") ?? "").trim() !== "") return { error: "No pudimos procesar tu pedido. Intenta de nuevo." };
  if (!(await allow(`checkout:${await getClientIp()}`, 8, 10 * 60_000))) {
    return { error: "Demasiados pedidos seguidos desde tu conexión. Espera unos minutos e inténtalo de nuevo." };
  }
  const parsed = schema.safeParse({
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail"),
    customerPhone: formData.get("customerPhone"),
    address: formData.get("address"),
    city: formData.get("city"),
    zoneId: formData.get("zoneId"),
    couponCode: formData.get("couponCode") || undefined,
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const data = parsed.data;

  const cartId = await getCartId(false);
  const items = cartId ? await db.cartItem.findMany({ where: { cartId } }) : [];
  if (items.length === 0) return { error: "Tu carrito está vacío" };

  const zone = await db.shippingZone.findUnique({ where: { id: data.zoneId } });
  if (!zone) return { fieldErrors: { zoneId: "Zona de envío no válida" } };

  const products = await db.product.findMany({
    where: { id: { in: items.map((i) => i.productId) } },
    include: { variants: true, options: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: {
    productId: string; productName: string; variantName: string | null;
    unitPrice: number; quantity: number; personalization: Record<string, string>;
  }[] = [];

  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product || !product.active || product.quoteOnly) {
      return { error: "Un producto de tu carrito ya no está disponible. Quítalo e intenta de nuevo." };
    }
    const variant = item.variantId ? product.variants.find((v) => v.id === item.variantId) : undefined;
    if (product.variants.length > 0 && !variant) {
      return { error: `Elige de nuevo la opción de "${product.name}"` };
    }
    // Se revalida: las opciones del producto pudieron cambiar desde que se agregó al carrito.
    const defs: OptionDef[] = product.options.map((o) => ({
      key: o.key, label: o.label, type: o.type as OptionType, required: o.required,
      config: (o.config ?? {}) as Record<string, unknown>,
    }));
    const stored = (item.personalization ?? {}) as Record<string, unknown>;
    const imageIds = defs.filter((d) => d.type === "IMAGE").map((d) => String(stored[d.key] ?? "")).filter(Boolean);
    const uploadRows = imageIds.length
      ? await db.upload.findMany({ where: { id: { in: imageIds } }, select: { id: true, width: true, height: true } })
      : [];
    const check = validatePersonalization(defs, stored, new Map(uploadRows.map((u) => [u.id, u])));
    if (!check.ok) return { error: `La personalización de "${product.name}" ya no es válida. Edítala y vuelve a agregarla.` };

    lines.push({
      productId: product.id,
      productName: product.name,
      variantName: variant?.name ?? null,
      unitPrice: product.basePrice + (variant?.priceDelta ?? 0),
      quantity: item.quantity,
      personalization: check.values,
    });
  }

  const coupon = data.couponCode ? await db.coupon.findUnique({ where: { code: data.couponCode } }) : null;
  if (data.couponCode && !coupon) return { fieldErrors: { couponCode: "Cupón no válido" } };
  const totals = orderTotals(lines, coupon, zone);
  if (coupon && totals.discount === 0) return { fieldErrors: { couponCode: "El cupón no aplica a este pedido" } };

  const order = await db.order.create({
    data: {
      customerName: data.customerName,
      customerEmail: data.customerEmail,
      customerPhone: data.customerPhone,
      address: data.address,
      city: data.city,
      notes: data.notes ?? "",
      shippingZone: zone.name,
      subtotal: totals.subtotal,
      shippingCost: totals.shipping,
      discount: totals.discount,
      total: totals.total,
      couponCode: coupon?.code ?? null,
      paymentProvider: paymentProvider.id,
      accessToken: newAccessToken(),
      items: { create: lines },
    },
  });

  await db.cart.delete({ where: { id: cartId! } });
  await clearCartCookie();
  // El enlace privado con token es la llave del pedido; el correo por sí solo ya no da acceso completo.
  redirect(`/pedido/${order.number}?t=${order.accessToken}`);
}
