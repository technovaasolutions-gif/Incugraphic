import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readImageInfo } from "@/lib/image-info";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { allow } from "@/server/rate-limit";
import { saveFile } from "@/server/storage";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allow(`upload:${ip}`, 20, 10 * 60_000)) {
    return NextResponse.json({ error: "Demasiadas subidas, intenta en unos minutos" }, { status: 429 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "La imagen supera 8 MB" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  // Se confía en los bytes, no en el Content-Type ni la extensión enviados por el cliente.
  const info = readImageInfo(bytes);
  if (!info) return NextResponse.json({ error: "Sólo se aceptan PNG, JPG o WebP" }, { status: 415 });

  const storageKey = await saveFile(bytes, info.mime);
  const upload = await db.upload.create({
    data: {
      storageKey,
      originalName: file.name.slice(0, 120),
      mime: info.mime,
      size: bytes.length,
      width: info.width,
      height: info.height,
    },
  });
  return NextResponse.json({ id: upload.id, width: info.width, height: info.height });
}
