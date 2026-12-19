import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

const root = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** Guarda bytes en disco y devuelve la clave de almacenamiento. Sustituible por S3 sin tocar a los llamadores. */
export async function saveFile(bytes: Buffer, mime: string): Promise<string> {
  const key = `${randomUUID()}.${EXT[mime] ?? "bin"}`;
  await mkdir(root(), { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ root(), key), bytes);
  return key;
}

export async function readStoredFile(key: string): Promise<Buffer | null> {
  // La clave sale de la BD, pero se valida igualmente para impedir path traversal.
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|bin)$/.test(key)) return null;
  try {
    return await readFile(path.join(/*turbopackIgnore: true*/ root(), key));
  } catch {
    return null;
  }
}

export async function deleteStoredFile(key: string): Promise<void> {
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp|bin)$/.test(key)) return;
  await unlink(path.join(/*turbopackIgnore: true*/ root(), key)).catch(() => undefined);
}
