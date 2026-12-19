/**
 * Quita metadatos (EXIF con ubicación GPS, comentarios, XMP…) de imágenes subidas por clientes, sin
 * decodificar ni recomprimir los píxeles y sin dependencias nativas. Si el archivo no se puede recorrer
 * con seguridad, se devuelve tal cual.
 */

function stripJpeg(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return buf;
    const marker = buf[i + 1];
    if (marker === 0xff) { i++; continue; } // relleno
    if (marker === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); } // datos de imagen: copiar hasta el final
    if (marker === 0xd9) { out.push(buf.subarray(i)); return Buffer.concat(out); }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { out.push(buf.subarray(i, i + 2)); i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return buf;
    // APP1 (EXIF/XMP), APP13 (IPTC/Photoshop) y COM (comentarios) se descartan.
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!drop) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return buf;
}

const PNG_DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);

function stripPng(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.toString("latin1", i + 4, i + 8);
    const end = i + 12 + len;
    if (end > buf.length) return buf;
    if (!PNG_DROP.has(type)) out.push(buf.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  return Buffer.concat(out);
}

function stripWebp(buf: Buffer): Buffer {
  const out: Buffer[] = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const type = buf.toString("latin1", i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    const end = i + 8 + size + (size % 2);
    if (end > buf.length + 1) return buf;
    const chunk = Buffer.from(buf.subarray(i, Math.min(end, buf.length)));
    if (type === "EXIF" || type === "XMP ") { i = end; continue; }
    if (type === "VP8X" && chunk.length > 8) chunk[8] &= ~(0x08 | 0x04); // apaga los indicadores EXIF y XMP
    out.push(chunk);
    i = end;
  }
  const body = Buffer.concat(out);
  const header = Buffer.from(buf.subarray(0, 12));
  header.writeUInt32LE(body.length + 4, 4); // tamaño RIFF = "WEBP" (4) + chunks
  return Buffer.concat([header, body]);
}

export function stripImageMetadata(buf: Buffer, mime: string): Buffer {
  try {
    if (mime === "image/jpeg") return stripJpeg(buf);
    if (mime === "image/png") return stripPng(buf);
    if (mime === "image/webp") return stripWebp(buf);
  } catch {
    /* archivo raro: se conserva tal cual */
  }
  return buf;
}
