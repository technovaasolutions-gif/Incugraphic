/** Normaliza un valor JSON de la BD a string[] (las listas se guardan como JSON en MySQL). */
export function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
}
