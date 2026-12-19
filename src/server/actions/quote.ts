"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { getClientIp } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";

export type QuoteState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | null;

const schema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo no válido")),
  phone: z.string().trim().min(7, "Teléfono no válido").max(30),
  description: z.string().trim().min(10, "Cuéntanos un poco más (mín. 10 caracteres)").max(2000),
  productId: z.string().optional(),
});

export async function requestQuote(_prev: QuoteState, formData: FormData): Promise<QuoteState> {
  if (String(formData.get("website") ?? "").trim() !== "") return { ok: true }; // robot: se finge éxito sin guardar nada
  if (!(await allow(`quote:${await getClientIp()}`, 4, 10 * 60_000))) {
    return { error: "Enviaste varias solicitudes seguidas. Espera unos minutos e inténtalo de nuevo." };
  }
  const parsed = schema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    description: formData.get("description"),
    productId: formData.get("productId") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  const uploadId = String(formData.get("uploadId") ?? "");
  const upload = uploadId ? await db.upload.findUnique({ where: { id: uploadId }, select: { id: true } }) : null;
  await db.quoteRequest.create({ data: { ...parsed.data, uploadIds: upload ? [upload.id] : [] } });
  return { ok: true };
}
