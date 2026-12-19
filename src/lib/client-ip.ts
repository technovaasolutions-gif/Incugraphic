const IP_RE = /^[0-9a-fA-F:.]{2,45}$/;
const clean = (v?: string | null) => {
  const t = (v ?? "").trim();
  return IP_RE.test(t) ? t : "";
};

/**
 * Elige la IP del visitante sin dejarse engañar por una cabecera X-Forwarded-For falsificada.
 *
 * Un proxy honesto AÑADE la IP real al final de X-Forwarded-For, mientras que un atacante sólo controla
 * lo que viene antes. Por eso se usa la entrada MÁS A LA DERECHA, no la primera.
 * Si el hosting expone una cabecera propia y fiable (p. ej. CF-Connecting-IP en Cloudflare), se puede
 * indicar con la variable CLIENT_IP_HEADER y tiene prioridad.
 */
export function pickClientIp(h: { forwardedFor?: string | null; realIp?: string | null; custom?: string | null }): string {
  const custom = clean((h.custom ?? "").split(",")[0]);
  if (custom) return custom;
  const parts = (h.forwardedFor ?? "").split(",");
  for (let i = parts.length - 1; i >= 0; i--) {
    const ip = clean(parts[i]);
    if (ip) return ip;
  }
  return clean(h.realIp) || "desconocida";
}
