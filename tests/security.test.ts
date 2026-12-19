import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { pickClientIp } from "@/lib/client-ip";
import { decideOrderAccess, newAccessToken } from "@/lib/order-access";
import { readImageInfo } from "@/lib/image-info";
import { stripImageMetadata } from "@/lib/upload-sanitize";
import { allow, isLimited, record, resetKey } from "@/server/rate-limit";

describe("pickClientIp", () => {
  it("usa la entrada más a la derecha: lo que falsifica el atacante queda a la izquierda", () => {
    expect(pickClientIp({ forwardedFor: "6.6.6.6, 203.0.113.9" })).toBe("203.0.113.9");
    expect(pickClientIp({ forwardedFor: "203.0.113.9" })).toBe("203.0.113.9");
  });
  it("ignora entradas inválidas y cae a x-real-ip o a 'desconocida'", () => {
    expect(pickClientIp({ forwardedFor: "1.2.3.4, <script>" })).toBe("1.2.3.4");
    expect(pickClientIp({ realIp: "198.51.100.7" })).toBe("198.51.100.7");
    expect(pickClientIp({})).toBe("desconocida");
    expect(pickClientIp({ forwardedFor: "x".repeat(500) })).toBe("desconocida");
  });
  it("una cabecera propia del hosting tiene prioridad", () => {
    expect(pickClientIp({ custom: "2001:db8::1", forwardedFor: "1.1.1.1" })).toBe("2001:db8::1");
  });
});

describe("acceso a pedidos", () => {
  const withToken = { customerEmail: "Ana@Example.com", accessToken: "t".repeat(32) };
  const legacy = { customerEmail: "ana@example.com", accessToken: null };
  it("el token da acceso completo", () => {
    expect(decideOrderAccess(withToken, { token: "t".repeat(32) })).toBe("full");
  });
  it("el correo solo da vista básica cuando el pedido tiene token", () => {
    expect(decideOrderAccess(withToken, { email: "ana@example.com" })).toBe("basic");
    expect(decideOrderAccess(withToken, { email: " ANA@example.com " })).toBe("basic");
  });
  it("los pedidos antiguos sin token conservan el acceso por correo", () => {
    expect(decideOrderAccess(legacy, { email: "ana@example.com" })).toBe("full");
  });
  it("rechaza token o correo incorrectos y valores vacíos", () => {
    expect(decideOrderAccess(withToken, { token: "x".repeat(32) })).toBe("none");
    expect(decideOrderAccess(withToken, { token: "corto" })).toBe("none");
    expect(decideOrderAccess(withToken, { email: "otra@example.com" })).toBe("none");
    expect(decideOrderAccess(withToken, {})).toBe("none");
    expect(decideOrderAccess(legacy, { token: "algo" })).toBe("none");
  });
  it("los tokens generados son largos, únicos y seguros para URL", () => {
    const a = newAccessToken(), b = newAccessToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(a).not.toBe(b);
  });
});

const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

describe("stripImageMetadata", () => {
  it("quita EXIF/comentarios de un JPEG y conserva JFIF y las dimensiones", () => {
    const seg = (marker: number, payload: Buffer) => {
      const h = Buffer.from([0xff, marker, 0, 0]); h.writeUInt16BE(payload.length + 2, 2);
      return Buffer.concat([h, payload]);
    };
    const sof = seg(0xc0, Buffer.from([0x08, 0x01, 0xf4, 0x03, 0x20, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    const jpg = Buffer.concat([
      Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0")),
      seg(0xe1, Buffer.from("Exif\0\0GPS-LAT-33.45")), seg(0xfe, Buffer.from("comentario-secreto")), sof,
      Buffer.from([0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9]),
    ]);
    const out = stripImageMetadata(jpg, "image/jpeg");
    expect(out.includes("Exif")).toBe(false);
    expect(out.includes("comentario-secreto")).toBe(false);
    expect(out.includes("JFIF")).toBe(true);
    expect(readImageInfo(out)).toEqual({ mime: "image/jpeg", width: 800, height: 500 });
    expect(out.subarray(-2).equals(Buffer.from([0xff, 0xd9]))).toBe(true);
  });

  it("quita tEXt/eXIf/tIME de un PNG y conserva IHDR e IDAT", () => {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1200, 0); ihdr.writeUInt32BE(800, 4); ihdr[8] = 8; ihdr[9] = 2;
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr),
      chunk("tEXt", Buffer.from("Author\0secreto")), chunk("eXIf", Buffer.from("GPS")), chunk("tIME", Buffer.alloc(7)),
      chunk("IDAT", Buffer.from([1, 2, 3])), chunk("IEND", Buffer.alloc(0)),
    ]);
    const out = stripImageMetadata(png, "image/png");
    expect(out.includes("secreto")).toBe(false);
    expect(out.includes("eXIf")).toBe(false);
    expect(out.includes("IDAT")).toBe(true);
    expect(readImageInfo(out)).toEqual({ mime: "image/png", width: 1200, height: 800 });
    expect(out.length).toBeLessThan(png.length);
  });

  it("quita EXIF/XMP de un WebP, apaga sus indicadores y deja el tamaño RIFF correcto", () => {
    const wchunk = (t: string, d: Buffer) => {
      const h = Buffer.alloc(8); h.write(t, 0, "latin1"); h.writeUInt32LE(d.length, 4);
      return Buffer.concat([h, d, d.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
    };
    const vp8x = Buffer.alloc(10); vp8x[0] = 0x08 | 0x04; vp8x.writeUIntLE(1999, 4, 3); vp8x.writeUIntLE(999, 7, 3);
    const body = Buffer.concat([Buffer.from("WEBP"), wchunk("VP8X", vp8x), wchunk("ALPH", Buffer.from([1, 2, 3, 4])), wchunk("EXIF", Buffer.from("GPS-secreto")), wchunk("XMP ", Buffer.from("<x/>")), wchunk("VP8L", Buffer.from([9, 9]))]);
    const head = Buffer.alloc(8); head.write("RIFF", 0, "latin1"); head.writeUInt32LE(body.length, 4);
    const webp = Buffer.concat([head, body]);
    const out = stripImageMetadata(webp, "image/webp");
    expect(out.includes("GPS-secreto")).toBe(false);
    expect(out.includes("EXIF")).toBe(false);
    expect(out[20] & (0x08 | 0x04)).toBe(0);
    expect(out.readUInt32LE(4)).toBe(out.length - 8);
    expect(readImageInfo(out)).toEqual({ mime: "image/webp", width: 2000, height: 1000 });
  });

  it("devuelve intacto un archivo que no puede recorrer", () => {
    const rare = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1, 2]);
    expect(stripImageMetadata(rare, "image/jpeg").equals(rare)).toBe(true);
    expect(stripImageMetadata(Buffer.from("zzz"), "image/gif").toString()).toBe("zzz");
  });
});

describe("límites de uso", () => {
  it("allow corta al llegar al límite y se libera con el tiempo", () => {
    const k = "t:allow";
    expect([1, 2, 3, 4].map((i) => allow(k, 3, 1000, 1000 + i))).toEqual([true, true, true, false]);
    expect(allow(k, 3, 1000, 5000)).toBe(true);
    resetKey(k);
  });
  it("isLimited + record cuentan sólo lo que se registra (fallos de login)", () => {
    const k = "t:fail";
    for (let i = 0; i < 4; i++) { expect(isLimited(k, 5, 1000, 100 + i)).toBe(false); record(k, 1000, 100 + i); }
    record(k, 1000, 104);
    expect(isLimited(k, 5, 1000, 105)).toBe(true);
    expect(isLimited(k, 5, 1000, 5000)).toBe(false);
    resetKey(k);
    expect(isLimited(k, 1, 1000, 105)).toBe(false);
  });
  it("un mapa de huellas distintas no crece sin límite", () => {
    for (let i = 0; i < 6000; i++) allow(`spoof:${i}`, 1, 1000, 1000);
    expect(allow("spoof:final", 1, 1000, 100 * 3600_000)).toBe(true);
  });
});

