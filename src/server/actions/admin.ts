"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { isLimited, record, resetKey } from "@/server/rate-limit";
import { getClientIp } from "@/server/client-ip";
import { requireAdmin } from "@/server/admin-auth";
import { seedCatalog } from "@/server/seed-catalog";
import { canTransition, ORDER_STATUSES, type OrderStatusValue } from "@/lib/order-status";
import { ADMIN_COOKIE, ADMIN_TTL_SECONDS, createAdminToken, passwordMatches } from "@/lib/session";

export type LoginState = { error?: string } | null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LOGIN_WINDOW = 15 * 60_000;

export async function adminLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const ip = await getClientIp();
  const key = `login-fail:${ip}`;
  // Límite POR VISITANTE y sólo sobre fallos: quien adivina no puede dejar fuera al dueño desde otra conexión.
  if (await isLimited(key, 5, LOGIN_WINDOW)) return { error: "Demasiados intentos desde tu conexión. Espera unos minutos e inténtalo de nuevo." };
  // Ante muchos fallos en total (ataque repartido en varias IP) se enlentece a todos, pero nadie queda bloqueado.
  if (await isLimited("login-fail:all", 40, LOGIN_WINDOW)) await sleep(2500);

  if (!passwordMatches(String(formData.get("password") ?? ""))) {
    await record(key, LOGIN_WINDOW);
    await record("login-fail:all", LOGIN_WINDOW);
    await sleep(700);
    return { error: "Contraseña incorrecta" };
  }
  await resetKey(key);
  let token: string;
  try {
    token = createAdminToken();
  } catch {
    // Falta o es muy corto SESSION_SECRET: se explica en vez de mostrar un error genérico.
    return { error: "La tienda no está bien configurada: define la variable SESSION_SECRET (mínimo 32 caracteres) y vuelve a desplegar." };
  }
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_TTL_SECONDS,
  });
  redirect("/admin");
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

export async function updateOrderStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("orderId") ?? "");
  const to = String(formData.get("status") ?? "") as OrderStatusValue;
  if (!ORDER_STATUSES.includes(to)) return;
  const order = await db.order.findUnique({ where: { id } });
  if (!order || !canTransition(order.status as OrderStatusValue, to)) return;
  await db.order.update({
    where: { id },
    data: { status: to, ...(to === "PAID" ? { paidAt: new Date() } : {}) },
  });
  revalidatePath(`/admin/pedidos/${order.number}`);
  revalidatePath("/admin");
}

/** Adjunta la prueba de diseño (imagen ya subida) a un ítem y deja el pedido esperando aprobación. */
export async function attachProof(formData: FormData) {
  await requireAdmin();
  const itemId = String(formData.get("itemId") ?? "");
  const uploadId = String(formData.get("uploadId") ?? "");
  const upload = await db.upload.findUnique({ where: { id: uploadId } });
  const item = await db.orderItem.findUnique({ where: { id: itemId }, include: { order: true } });
  if (!upload || !item) return;
  await db.orderItem.update({
    where: { id: itemId },
    data: { proofUrl: `/api/files/${upload.id}`, proofStatus: "PENDING", proofNote: "" },
  });
  if (canTransition(item.order.status as OrderStatusValue, "AWAITING_APPROVAL")) {
    await db.order.update({ where: { id: item.orderId }, data: { status: "AWAITING_APPROVAL" } });
  }
  revalidatePath(`/admin/pedidos/${item.order.number}`);
}

const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido"),
  description: z.string().trim().max(4000),
  basePrice: z.coerce.number().int().min(0).max(100_000_000),
  compareAtPrice: z.coerce.number().int().min(0).max(100_000_000).optional(),
  categoryId: z.string().min(1),
  active: z.boolean(),
  quoteOnly: z.boolean(),
  image: z.string().trim().max(500),
});

export async function saveProduct(formData: FormData) {
  await requireAdmin();
  const parsed = productSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") ?? "",
    basePrice: formData.get("basePrice"),
    compareAtPrice: formData.get("compareAtPrice") || undefined,
    categoryId: formData.get("categoryId"),
    active: formData.get("active") === "on",
    quoteOnly: formData.get("quoteOnly") === "on",
    image: formData.get("image") ?? "",
  });
  if (!parsed.success) redirect("/admin/productos?error=datos");
  const { id, image, compareAtPrice, ...rest } = parsed.data;
  const data = { ...rest, compareAtPrice: compareAtPrice && compareAtPrice > rest.basePrice ? compareAtPrice : null, images: image ? [image] : [] };
  const saved = id
    ? await db.product.update({ where: { id }, data })
    : await db.product.create({ data });
  revalidatePath("/", "layout");
  redirect(`/admin/productos/${saved.id}`);
}

export async function addVariant(formData: FormData) {
  await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const parsed = z.object({ name: z.string().trim().min(1).max(80), priceDelta: z.coerce.number().int().min(-10_000_000).max(10_000_000) })
    .safeParse({ name: formData.get("name"), priceDelta: formData.get("priceDelta") || 0 });
  if (!parsed.success || !productId) return;
  const count = await db.productVariant.count({ where: { productId } });
  await db.productVariant.create({ data: { productId, sortOrder: count, ...parsed.data } });
  revalidatePath(`/admin/productos/${productId}`);
}

export async function deleteVariant(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const v = await db.productVariant.delete({ where: { id } }).catch(() => null);
  if (v) revalidatePath(`/admin/productos/${v.productId}`);
}

const optionSchema = z.object({
  key: z.string().trim().regex(/^[a-z0-9_]{1,30}$/, "Clave: minúsculas, números o _"),
  label: z.string().trim().min(1).max(80),
  type: z.enum(["TEXT", "IMAGE", "SELECT", "COLOR"]),
  required: z.boolean(),
  maxLength: z.coerce.number().int().min(1).max(500).optional(),
  minWidth: z.coerce.number().int().min(0).max(20000).optional(),
  minHeight: z.coerce.number().int().min(0).max(20000).optional(),
  choices: z.string().max(1000).optional(),
});

export async function addOption(formData: FormData) {
  await requireAdmin();
  const productId = String(formData.get("productId") ?? "");
  const parsed = optionSchema.safeParse({
    key: formData.get("key"),
    label: formData.get("label"),
    type: formData.get("type"),
    required: formData.get("required") === "on",
    maxLength: formData.get("maxLength") || undefined,
    minWidth: formData.get("minWidth") || undefined,
    minHeight: formData.get("minHeight") || undefined,
    choices: formData.get("choices") || undefined,
  });
  if (!parsed.success || !productId) return;
  const { key, label, type, required, maxLength, minWidth, minHeight, choices } = parsed.data;
  const list = (choices ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  const config =
    type === "TEXT" ? { maxLength: maxLength ?? 60 }
    : type === "IMAGE" ? { minWidth: minWidth ?? 0, minHeight: minHeight ?? 0 }
    : { choices: list };
  if ((type === "SELECT") && list.length === 0) return;
  const count = await db.personalizationOption.count({ where: { productId } });
  await db.personalizationOption
    .create({ data: { productId, key, label, type, required, config, sortOrder: count } })
    .catch(() => null); // clave duplicada: se ignora
  revalidatePath(`/admin/productos/${productId}`);
}

export async function deleteOption(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const o = await db.personalizationOption.delete({ where: { id } }).catch(() => null);
  if (o) revalidatePath(`/admin/productos/${o.productId}`);
}

export async function updateQuote(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({
    id: z.string().min(1),
    status: z.enum(["NEW", "QUOTED", "CLOSED"]),
    response: z.string().trim().max(2000),
  }).safeParse({ id: formData.get("id"), status: formData.get("status"), response: formData.get("response") ?? "" });
  if (!parsed.success) return;
  await db.quoteRequest.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status, response: parsed.data.response } });
  revalidatePath("/admin/cotizaciones");
}

// ───────────── Configuración: catálogo de ejemplo, categorías, envíos y cupones ─────────────

const CONFIG = "/admin/configuracion";
const go = (kind: "ok" | "error", code: string): never => redirect(`${CONFIG}?${kind}=${code}`);

/** Carga categorías, productos, zonas de envío y un cupón de ejemplo. Sólo si la tienda está vacía. */
export async function loadSampleCatalog() {
  await requireAdmin();
  const [categories, products] = await Promise.all([db.category.count(), db.product.count()]);
  if (categories > 0 || products > 0) go("error", "no-vacia");
  await seedCatalog(db);
  revalidatePath("/", "layout");
  go("ok", "catalogo");
}

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  description: z.string().trim().max(190),
  sortOrder: z.coerce.number().int().min(0).max(1000),
});

export async function saveCategory(formData: FormData) {
  await requireAdmin();
  const parsed = categorySchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") ?? "",
    sortOrder: formData.get("sortOrder") || 0,
  });
  if (!parsed.success) go("error", "categoria-datos");
  const { id, ...data } = parsed.data!;
  try {
    if (id) await db.category.update({ where: { id }, data });
    else await db.category.create({ data });
  } catch {
    go("error", "categoria-repetida"); // slug duplicado
  }
  revalidatePath("/", "layout");
  go("ok", "categoria");
}

export async function deleteCategory(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if ((await db.product.count({ where: { categoryId: id } })) > 0) go("error", "categoria-con-productos");
  await db.category.delete({ where: { id } }).catch(() => null);
  revalidatePath("/", "layout");
  go("ok", "categoria");
}

const zoneSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(120),
  price: z.coerce.number().int().min(0).max(10_000_000),
  freeOver: z.coerce.number().int().min(1).max(100_000_000).optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000),
});

export async function saveZone(formData: FormData) {
  await requireAdmin();
  const parsed = zoneSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    price: formData.get("price"),
    freeOver: formData.get("freeOver") || undefined,
    sortOrder: formData.get("sortOrder") || 0,
  });
  if (!parsed.success) go("error", "envio-datos");
  const { id, freeOver, ...rest } = parsed.data!;
  const data = { ...rest, freeOver: freeOver ?? null };
  if (id) await db.shippingZone.update({ where: { id }, data }).catch(() => null);
  else await db.shippingZone.create({ data });
  go("ok", "envio");
}

export async function deleteZone(formData: FormData) {
  await requireAdmin();
  // Los pedidos guardan el nombre de la zona, no una referencia: se puede borrar sin afectar el historial.
  await db.shippingZone.delete({ where: { id: String(formData.get("id") ?? "") } }).catch(() => null);
  go("ok", "envio");
}

const couponSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/),
  kind: z.enum(["percent", "amount"]),
  value: z.coerce.number().int().min(1).max(100_000_000),
  minSubtotal: z.coerce.number().int().min(0).max(100_000_000),
  active: z.boolean(),
  expiresAt: z.string().optional(),
});

export async function saveCoupon(formData: FormData) {
  await requireAdmin();
  const parsed = couponSchema.safeParse({
    id: formData.get("id") || undefined,
    code: formData.get("code"),
    kind: formData.get("kind"),
    value: formData.get("value"),
    minSubtotal: formData.get("minSubtotal") || 0,
    active: formData.get("active") === "on",
    expiresAt: formData.get("expiresAt") || undefined,
  });
  if (!parsed.success || (parsed.data.kind === "percent" && parsed.data.value > 100)) go("error", "cupon-datos");
  const { id, kind, value, expiresAt, ...rest } = parsed.data!;
  const data = {
    ...rest,
    percentOff: kind === "percent" ? value : null,
    amountOff: kind === "amount" ? value : null,
    expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`) : null,
  };
  try {
    if (id) await db.coupon.update({ where: { id }, data });
    else await db.coupon.create({ data });
  } catch {
    go("error", "cupon-repetido");
  }
  go("ok", "cupon");
}

export async function deleteCoupon(formData: FormData) {
  await requireAdmin();
  await db.coupon.delete({ where: { id: String(formData.get("id") ?? "") } }).catch(() => null);
  go("ok", "cupon");
}
