import { randomBytes, timingSafeEqual } from "node:crypto";

/** 24 bytes aleatorios (192 bits) en base64url: 32 caracteres imposibles de adivinar. */
export const newAccessToken = () => randomBytes(24).toString("base64url");

/**
 * full  = detalle completo y acciones (ver personalización, pruebas, aprobar, pagar).
 * basic = sólo estado, productos y totales (se llega con número + correo).
 * none  = sin acceso.
 */
export type OrderAccess = "full" | "basic" | "none";

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Los pedidos con token exigen el token para el acceso completo. El correo, que no es un secreto,
 * sólo da la vista básica. Los pedidos antiguos (sin token) conservan el método anterior.
 */
export function decideOrderAccess(
  order: { customerEmail: string; accessToken: string | null },
  creds: { token?: string | null; email?: string | null },
): OrderAccess {
  if (creds.token && order.accessToken && safeEqual(creds.token, order.accessToken)) return "full";
  const email = (creds.email ?? "").trim().toLowerCase();
  if (email && safeEqual(email, order.customerEmail.toLowerCase())) return order.accessToken ? "basic" : "full";
  return "none";
}
