import { db } from "@/lib/db";
import type { OptionDef, OptionType } from "@/lib/personalization";

// Este archivo NO es "use server": sus funciones no se exponen como endpoints públicos.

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
