import { beforeAll, describe, expect, it } from "vitest";
import { readImageInfo } from "@/lib/image-info";
import { canTransition, nextStatuses } from "@/lib/order-status";
import { createAdminToken, verifyAdminToken } from "@/lib/session";

describe("readImageInfo", () => {
  it("lee dimensiones de un PNG", () => {
    const png = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
    png.writeUInt32BE(1200, 16);
    png.writeUInt32BE(800, 20);
    expect(readImageInfo(png)).toEqual({ mime: "image/png", width: 1200, height: 800 });
  });

  it("lee dimensiones de un JPEG (SOF0)", () => {
    const jpg = Buffer.from([
      0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xf4, 0x03, 0x20, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(readImageInfo(jpg)).toEqual({ mime: "image/jpeg", width: 800, height: 500 });
  });

  it("rechaza contenido que no es imagen", () => {
    expect(readImageInfo(Buffer.from("<svg onload=alert(1)></svg>".padEnd(40)))).toBeNull();
  });
});

describe("order status", () => {
  it("sólo permite transiciones válidas", () => {
    expect(canTransition("PAID", "IN_DESIGN")).toBe(true);
    expect(canTransition("PAID", "SHIPPED")).toBe(false);
    expect(nextStatuses("DELIVERED")).toEqual([]);
    expect(canTransition("SHIPPED", "CANCELLED")).toBe(false);
  });
});

describe("admin token", () => {
  beforeAll(() => {
    process.env.SESSION_SECRET = "x".repeat(40);
  });
  it("verifica un token válido y rechaza alterado o vencido", () => {
    const t = createAdminToken(1_000);
    expect(verifyAdminToken(t, 2_000)).toBe(true);
    expect(verifyAdminToken(t.replace("admin", "admix"), 2_000)).toBe(false);
    expect(verifyAdminToken(t, 1_000 + 8 * 24 * 3600 * 1000)).toBe(false);
    expect(verifyAdminToken(undefined)).toBe(false);
  });
});
