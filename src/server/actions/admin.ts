"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { allow } from "@/server/rate-limit";
import { requireAdmin } from "@/server/admin-auth";
import { canTransition, ORDER_STATUSES, type OrderStatusValue } from "@/lib/order-status";
import { ADMIN_COOKIE, ADMIN_TTL_SECONDS, createAdminToken, passwordMatches } from "@/lib/session";

export type LoginState = { error?: string } | null;

export async function adminLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!allow("admin-login", 8, 15 * 60_000)) return { error: "Demasiados intentos. Espera unos minutos." };
  if (!passwordMatches(String(formData.get("password") ?? ""))) return { error: "Contraseña incorrecta" };
  (await cookies()).set(ADMIN_COOKIE, createAdminToken(), {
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
