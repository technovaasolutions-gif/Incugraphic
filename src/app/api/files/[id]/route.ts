import { db } from "@/lib/db";
import { readStoredFile } from "@/server/storage";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const upload = await db.upload.findUnique({ where: { id } });
  if (!upload) return new Response("No encontrado", { status: 404 });
  const bytes = await readStoredFile(upload.storageKey);
  if (!bytes) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": upload.mime,
      "Content-Disposition": `inline; filename="${encodeURIComponent(upload.originalName)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
