"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { MAX_QTY_PER_ITEM } from "@/lib/config";
import { validatePersonalization, type OptionDef, type OptionType } from "@/lib/personalization";
import { getCartId } from "@/server/cart";
import { revalidatePath } from "next/cache";

export type AddToCartState = { error?: string; fieldErrors?: Record<string, string> } | null;

const addSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantity: z.coerce.number().int().min(1).max(MAX_QTY_PER_ITEM),
});

export async function loadOptionDefs(productId: string): Promise<OptionDef[]> {
  const rows = await db.personalizationOption.findMany({ where: { productId }, orderBy: { sortOrder: "asc" } });
  return rows.map((o) => ({
    key: o.key,
    label: o.label,
    type: o.type as OptionType,
    required: o.required,
    config: (o.config ?? {}) as Record<string, unknown>,
  }));
}

export async function loadUploads(ids: string[]) {
  const rows = ids.length
    ? await db.upload.findMany({ where: { id: { in: ids } }, select: { id: true, width: true, height: true } })
    : [];
  return new Map(rows.map((u) => [u.id, u]));
}

export async function addToCart(_prev: AddToCartState, formData: FormData): Promise<AddToCartState> {
  const parsed = addSchema.safeParse({
    productId: formData.get("productId"),
    variantId: formData.get("variantId") || undefined,
    quantity: formData.get("quantity") ?? 1,
  });
  if (!parsed.success) return { error: "Revisa la cantidad (1 a " + MAX_QTY_PER_ITEM + ")" };
  const { productId, variantId, quantity } = parsed.data;

  const product = await db.product.findUnique({ where: { id: productId }, include: { variants: true } });
  if (!product || !product.active || product.quoteOnly) return { error: "Producto no disponible" };
  if (product.variants.length > 0 && !product.variants.some((v) => v.id === variantId)) {
    return { fieldErrors: { variantId: "Elige una opción" } };
  }

  const options = await loadOptionDefs(productId);
  const input: Record<string, unknown> = {};
  for (const o of options) input[o.key] = formData.get(`opt_${o.key}`);
  const uploadIds = options.filter((o) => o.type === "IMAGE").map((o) => String(input[o.key] ?? "")).filter(Boolean);
  const result = validatePersonalization(options, input, await loadUploads(uploadIds));
  if (!result.ok) return { fieldErrors: result.errors };

  const cartId = (await getCartId(true))!;
  await db.cartItem.create({
    data: { cartId, productId, variantId: variantId ?? null, quantity, personalization: result.values },
  });
  redirect("/carrito");
}

export async function updateQuantity(formData: FormData) {
  const id = String(formData.get("itemId") ?? "");
  const qty = z.coerce.number().int().min(1).max(MAX_QTY_PER_ITEM).safeParse(formData.get("quantity"));
  const cartId = await getCartId(false);
  if (!cartId || !qty.success) return;
  await db.cartItem.updateMany({ where: { id, cartId }, data: { quantity: qty.data } });
  revalidatePath("/carrito");
}

export async function removeItem(formData: FormData) {
  const id = String(formData.get("itemId") ?? "");
  const cartId = await getCartId(false);
  if (!cartId) return;
  await db.cartItem.deleteMany({ where: { id, cartId } });
  revalidatePath("/carrito");
}
