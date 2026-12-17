import { describe, expect, it } from "vitest";
import { validatePersonalization, type OptionDef, type UploadInfo } from "@/lib/personalization";

const options: OptionDef[] = [
  { key: "texto", label: "Texto", type: "TEXT", required: true, config: { maxLength: 10 } },
  { key: "color", label: "Color", type: "SELECT", required: false, config: { choices: ["Rojo", "Azul"] } },
  { key: "logo", label: "Logo", type: "IMAGE", required: false, config: { minWidth: 1000, minHeight: 1000 } },
  { key: "tinta", label: "Tinta", type: "COLOR", required: false, config: {} },
];
const uploads = new Map<string, UploadInfo>([
  ["u1", { id: "u1", width: 400, height: 400 }],
  ["u2", { id: "u2", width: 2000, height: 2000 }],
]);

describe("validatePersonalization", () => {
  it("acepta valores válidos y recorta espacios", () => {
    const r = validatePersonalization(options, { texto: "  Ana  ", color: "Rojo" }, uploads);
    expect(r).toEqual({ ok: true, values: { texto: "Ana", color: "Rojo" }, warnings: {} });
  });

  it("exige los campos obligatorios", () => {
    const r = validatePersonalization(options, {}, uploads);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.texto).toMatch(/obligatorio/);
  });

  it("rechaza texto largo, opciones inválidas y colores mal formados", () => {
    const r = validatePersonalization(
      options,
      { texto: "demasiado largo!", color: "Verde", tinta: "rojo" },
      uploads,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["color", "texto", "tinta"]);
  });

  it("acepta hex libre cuando no hay opciones de color definidas", () => {
    const r = validatePersonalization(options, { texto: "Hola", tinta: "#FFaa00" }, uploads);
    expect(r.ok).toBe(true);
  });

  it("advierte, sin bloquear, si la imagen es de baja resolución", () => {
    const low = validatePersonalization(options, { texto: "Hola", logo: "u1" }, uploads);
    expect(low.ok && low.warnings.logo).toMatch(/pixelada/);
    const high = validatePersonalization(options, { texto: "Hola", logo: "u2" }, uploads);
    expect(high.ok && high.warnings).toEqual({});
  });

  it("rechaza imágenes que no existen y descarta claves desconocidas", () => {
    expect(validatePersonalization(options, { texto: "Hola", logo: "nope" }, uploads).ok).toBe(false);
    const r = validatePersonalization(options, { texto: "Hola", hack: "x" }, uploads);
    expect(r.ok && r.values).toEqual({ texto: "Hola" });
  });
});
