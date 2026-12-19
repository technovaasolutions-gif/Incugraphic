import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readImageInfo } from "@/lib/image-info";
import { stripImageMetadata } from "@/lib/upload-sanitize";
import { MAX_UPLOAD_BYTES } from "@/lib/config";
import { ipFromHeaders } from "@/server/client-ip";
import { allow } from "@/server/rate-limit";
import { saveFile } from "@/server/storage";
import { maybeCleanup } from "@/server/upload-cleanup";

// Tope de espacio total para imágenes de clientes (MB). Protege la cuota del hosting.
const MAX_TOTAL_BYTES = (Number(process.env.UPLOAD_MAX_TOTAL_MB) || 2000) * 1024 * 1024;

export async function POST(req: Request) {
  const ip = ipFromHeaders(req.headers);
  // Límite por visitante (con IP fiable) y un tope global por hora que acota el daño de un ataque distribuido.
  if (!(await allow(`upload:${ip}`, 20, 10 * 60_000)) || !(await allow("upload:all", 400, 60 * 60_000))) {
    return NextResponse.json({ error: "Demasiadas subidas, intenta en unos minutos" }, { status: 429 });
  }

  // Se rechaza antes de leer el cuerpo si declara ser demasiado grande.
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 512 * 1024) {
    return NextResponse.json({ error: "La imagen supera 8 MB" }, { status: 413 });
  }

  const used = await db.upload.aggregate({ _sum: { size: true } });
  if ((used._sum.size ?? 0) > MAX_TOTAL_BYTES) {
    return NextResponse.json({ error: "No podemos recibir más imágenes por ahora. Escríbenos por WhatsApp." }, { status: 507 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "La imagen supera 8 MB" }, { status: 413 });
  }

  const original = Buffer.from(await file.arrayBuffer());
  // Se confía en los bytes, no en el Content-Type ni la extensión enviados por el cliente.
  const info = readImageInfo(original);
  if (!info) return NextResponse.json({ error: "Sólo se aceptan PNG, JPG o WebP" }, { status: 415 });

  // Se eliminan los metadatos (ubicación GPS, cámara, comentarios) antes de guardar.
  const bytes = stripImageMetadata(original, info.mime);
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

  // Limpieza oportunista de archivos huérfanos; nunca debe afectar a la respuesta.
  void maybeCleanup().catch((e) => console.error("[cleanup]", e instanceof Error ? e.message : e));

  return NextResponse.json({ id: upload.id, width: info.width, height: info.height });
}
