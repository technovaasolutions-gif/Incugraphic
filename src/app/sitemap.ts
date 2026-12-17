import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cats, products] = await Promise.all([
    db.category.findMany({ select: { slug: true } }),
    db.product.findMany({ where: { active: true }, select: { slug: true } }),
  ]);
  return [
    "", "/catalogo", "/cotizar", "/nosotros", "/legal",
    ...cats.map((c) => `/categoria/${c.slug}`),
    ...products.map((p) => `/producto/${p.slug}`),
  ].map((p) => ({ url: `${SITE_URL}${p}` }));
}
