const hits = new Map<string, number[]>();
const MAX_KEYS = 5000;

function recent(key: string, windowMs: number, now: number): number[] {
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  hits.set(key, list);
  return list;
}

/** Evita que un atacante que cambia de IP en cada petición haga crecer el mapa sin límite. */
function purge(now: number) {
  if (hits.size <= MAX_KEYS) return;
  for (const [k, list] of hits) {
    if (list.length === 0 || now - list[list.length - 1] > 60 * 60_000) hits.delete(k);
  }
}

/**
 * Límites en memoria (por instancia). Se reinician si la app se reinicia o Hostinger la apaga por
 * inactividad: frenan abuso básico, pero no sustituyen a una contraseña larga ni a un firewall.
 */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  purge(now);
  const list = recent(key, windowMs, now);
  if (list.length >= limit) return false;
  list.push(now);
  return true;
}

/** ¿Ya alcanzó el límite? No registra un intento nuevo (sirve para contar sólo fallos). */
export function isLimited(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  return recent(key, windowMs, now).length >= limit;
}

/** Registra un intento (p. ej. una contraseña incorrecta). */
export function record(key: string, windowMs: number, now = Date.now()): void {
  purge(now);
  recent(key, windowMs, now).push(now);
}

export function resetKey(key: string): void {
  hits.delete(key);
}
