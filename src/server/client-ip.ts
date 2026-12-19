import { headers } from "next/headers";
import { pickClientIp } from "@/lib/client-ip";

export function ipFromHeaders(h: Headers): string {
  const custom = process.env.CLIENT_IP_HEADER;
  return pickClientIp({
    forwardedFor: h.get("x-forwarded-for"),
    realIp: h.get("x-real-ip"),
    custom: custom ? h.get(custom) : null,
  });
}

/** IP del visitante para acciones de servidor y páginas. Ver pickClientIp para el criterio. */
export async function getClientIp(): Promise<string> {
  return ipFromHeaders(await headers());
}
