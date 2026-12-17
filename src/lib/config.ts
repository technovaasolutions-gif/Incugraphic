export const SITE_NAME = "Incugraphic";
export const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY ?? "COP";
export const LOCALE = process.env.NEXT_PUBLIC_LOCALE ?? "es-CO";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_QTY_PER_ITEM = 500;
