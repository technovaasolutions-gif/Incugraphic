export const SITE_NAME = "Incugraphic";
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY ?? "CLP";
export const LOCALE = process.env.NEXT_PUBLIC_LOCALE ?? "es-CL";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_QTY_PER_ITEM = 500;

// Datos de contacto y redes: sólo se muestran si se definen (no se inventan datos del negocio).
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
export const INSTAGRAM_URL = process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "";
export const FACEBOOK_URL = process.env.NEXT_PUBLIC_FACEBOOK_URL ?? "";
export const ANNOUNCEMENT =
  process.env.NEXT_PUBLIC_ANNOUNCEMENT ?? "Personaliza · Aprueba tu diseño antes de producir · Envíos a todo el país";
