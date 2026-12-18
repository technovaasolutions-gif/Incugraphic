import type { PrismaClient } from "../generated/prisma/client";

/**
 * Catálogo de ejemplo: categorías, productos con opciones de personalización, zonas de envío y un cupón.
 * Sólo CREA lo que falta (no modifica lo que ya existe), así que es seguro ejecutarlo más de una vez.
 * Lo usan el script `npm run db:seed` y el botón "Cargar catálogo de ejemplo" del panel.
 */

const COLORS = ["Negro", "Blanco", "Azul", "Rojo", "Rosado", "Verde"];
const text = (key: string, label: string, maxLength: number, required = false, sortOrder = 0) =>
  ({ key, label, type: "TEXT" as const, required, config: { maxLength }, sortOrder });
const image = (key: string, label: string, minWidth: number, minHeight: number, sortOrder = 1) =>
  ({ key, label, type: "IMAGE" as const, required: false, config: { minWidth, minHeight }, sortOrder });
const select = (key: string, label: string, choices: string[], required = true, sortOrder = 2) =>
  ({ key, label, type: "SELECT" as const, required, config: { choices }, sortOrder });

export async function seedCatalog(db: PrismaClient): Promise<{ products: number }> {
  const categories = [
    { slug: "agendas", name: "Agendas", description: "Agendas y libretas con tu nombre, logo o diseño.", sortOrder: 1 },
    { slug: "llaveros", name: "Llaveros", description: "Llaveros personalizados en acrílico, metal y más.", sortOrder: 2 },
    { slug: "figuras", name: "Figuras", description: "Figuras y coleccionables a pedido. Cotiza tu idea.", sortOrder: 3 },
    { slug: "vasos", name: "Vasos", description: "Vasos térmicos y de plástico con tu diseño.", sortOrder: 4 },
    { slug: "tazas", name: "Tazas", description: "Tazas personalizadas con foto, frase o logo.", sortOrder: 5 },
  ];
  for (const c of categories) {
    await db.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }
  const cat = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));

  const products = [
    {
      slug: "agenda-ejecutiva-2027", name: "Agenda ejecutiva 2027", basePrice: 45000, category: "agendas",
      description: "Agenda de tapa dura A5 con portada personalizada. Incluye marcador y banda elástica.",
      variants: [{ name: "Tapa negra", priceDelta: 0 }, { name: "Tapa azul", priceDelta: 0 }, { name: "Tapa vinotinto", priceDelta: 2000 }],
      options: [text("nombre", "Nombre en la portada", 30, true), image("logo", "Logo o imagen", 1200, 1200), select("acabado", "Acabado", ["Mate", "Brillante"])],
    },
    {
      slug: "agenda-escolar", name: "Agenda escolar personalizada", basePrice: 32000, category: "agendas",
      description: "Agenda semanal con portada a todo color y datos del estudiante.",
      variants: [{ name: "Tamaño A5", priceDelta: 0 }, { name: "Tamaño A4", priceDelta: 8000 }],
      options: [text("nombre", "Nombre del estudiante", 28, true), image("foto", "Imagen de portada", 1500, 1500)],
    },
    {
      slug: "llavero-acrilico", name: "Llavero de acrílico", basePrice: 8000, category: "llaveros",
      description: "Llavero de acrílico transparente impreso por ambas caras. Ideal para recuerdos y regalos corporativos.",
      variants: [{ name: "5 cm", priceDelta: 0 }, { name: "7 cm", priceDelta: 2000 }],
      options: [text("texto", "Texto (opcional)", 20), image("arte", "Imagen o logo", 800, 800)],
    },
    {
      slug: "llavero-metalico", name: "Llavero metálico grabado", basePrice: 12000, category: "llaveros",
      description: "Llavero de metal con grabado láser de nombre o fecha.",
      variants: [{ name: "Plateado", priceDelta: 0 }, { name: "Dorado", priceDelta: 1500 }],
      options: [text("texto", "Texto a grabar", 18, true)],
    },
    {
      slug: "figura-personalizada", name: "Figura personalizada", basePrice: 0, category: "figuras", quoteOnly: true,
      description: "Cuéntanos tu idea (personaje, mascota, retrato o logo en 3D) y te enviamos una cotización con tiempo de entrega.",
      variants: [], options: [],
    },
    {
      slug: "vaso-termico", name: "Vaso térmico 20 oz", basePrice: 38000, category: "vasos",
      description: "Vaso de acero inoxidable con tapa, mantiene tu bebida fría o caliente. Impresión a todo color.",
      variants: COLORS.slice(0, 4).map((name) => ({ name, priceDelta: 0 })),
      options: [text("nombre", "Nombre o frase", 24, true), image("arte", "Diseño o logo", 1000, 1000)],
    },
    {
      slug: "vaso-plastico", name: "Vaso plástico reutilizable", basePrice: 18000, category: "vasos",
      description: "Vaso con pitillo, apto para bebidas frías. Pedido mínimo recomendado: 10 unidades para eventos.",
      variants: [{ name: "16 oz", priceDelta: 0 }, { name: "24 oz", priceDelta: 3000 }],
      options: [text("texto", "Texto", 24), image("arte", "Imagen", 800, 800)],
    },
    {
      slug: "taza-ceramica", name: "Taza de cerámica 11 oz", basePrice: 22000, category: "tazas",
      description: "Taza blanca de cerámica con impresión por sublimación, apta para microondas y lavavajillas.",
      variants: [{ name: "Blanca", priceDelta: 0 }, { name: "Interior de color", priceDelta: 4000 }],
      options: [text("frase", "Frase o nombre", 40), image("foto", "Foto o diseño", 1200, 600), select("interior", "Color interior", ["Rojo", "Azul", "Rosado", "Negro"], false)],
    },
    {
      slug: "taza-magica", name: "Taza mágica (cambia de color)", basePrice: 30000, category: "tazas",
      description: "Al servir una bebida caliente, la taza negra revela tu foto o diseño.",
      variants: [], options: [image("foto", "Foto o diseño", 1200, 600), text("frase", "Frase", 40)],
    },
  ];

  // Precios anteriores (ofertas) de los productos de ejemplo.
  const compareAt: Record<string, number> = {
    "agenda-ejecutiva-2027": 55000,
    "llavero-acrilico": 10000,
    "vaso-termico": 45000,
    "taza-ceramica": 26000,
  };

  let created = 0;
  for (const p of products) {
    const { variants, options, category, ...rest } = p;
    const existing = await db.product.findUnique({ where: { slug: p.slug } });
    if (existing) continue;
    await db.product.create({
      data: {
        ...rest,
        quoteOnly: "quoteOnly" in p ? p.quoteOnly : false,
        categoryId: cat[category],
        compareAtPrice: compareAt[p.slug] ?? null,
        images: [],
        variants: { create: variants.map((v, i) => ({ ...v, sortOrder: i })) },
        options: { create: options },
      },
    });
    created++;
  }

  const zones = [
    { id: "zona-local", name: "Ciudad principal (1-2 días)", price: 7000, freeOver: 120000, sortOrder: 1 },
    { id: "zona-nacional", name: "Resto del país (3-5 días)", price: 14000, freeOver: 200000, sortOrder: 2 },
    { id: "zona-recogida", name: "Recoger en tienda", price: 0, freeOver: null, sortOrder: 3 },
  ];
  for (const z of zones) await db.shippingZone.upsert({ where: { id: z.id }, update: {}, create: z });

  await db.coupon.upsert({
    where: { code: "BIENVENIDO10" }, update: {},
    create: { code: "BIENVENIDO10", percentOff: 10, minSubtotal: 30000 },
  });

  return { products: created };
}
