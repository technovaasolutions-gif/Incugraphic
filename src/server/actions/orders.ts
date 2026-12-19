"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { decideOrderAccess } from "@/lib/order-access";
import { getClientIp } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";

const schema = z.object({
  orderNumber: z.coerce.number().int().positive(),
  token: z.string().max(100).optional(),
  email: z.string().trim().toLowerCase().max(200).optional(),
  itemId: z.string().min(1),
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
  note: z.string().trim().max(500).optional(),
});

/** El cliente aprueba la prueba o pide cambios. Requiere acceso completo (token, o correo en pedidos antiguos). */
export async function respondToProof(formData: FormData) {
  if (!(await allow(`proof:${await getClientIp()}`, 20, 10 * 60_000))) return;
  const parsed = schema.safeParse({
    orderNumber: formData.get("orderNumber"),
    token: formData.get("token") || undefined,
    email: formData.get("email") || undefined,
    itemId: formData.get("itemId"),
    decision: formData.get("decision"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) return;
  const { orderNumber, token, email, itemId, decision, note } = parsed.data;
  if (decision === "CHANGES_REQUESTED" && !note) return;

  const order = await db.order.findUnique({ where: { number: orderNumber }, include: { items: true } });
  if (!order || decideOrderAccess(order, { token, email }) !== "full") return;
  const item = order.items.find((i) => i.id === itemId);
  if (!item || item.proofStatus !== "PENDING") return;

  await db.orderItem.update({
    where: { id: itemId },
    data: { proofStatus: decision, proofNote: note ?? "" },
  });

  // Cuando todas las pruebas están aprobadas, el pedido pasa a producción; si piden cambios, vuelve a diseño.
  const statuses = order.items.map((i) => (i.id === itemId ? decision : i.proofStatus));
  if (decision === "CHANGES_REQUESTED") {
    await db.order.update({ where: { id: order.id }, data: { status: "IN_DESIGN" } });
  } else if (statuses.every((s) => s === "APPROVED" || s === "NONE")) {
    await db.order.update({ where: { id: order.id }, data: { status: "IN_PRODUCTION" } });
  }
  revalidatePath(`/pedido/${orderNumber}`);
}
