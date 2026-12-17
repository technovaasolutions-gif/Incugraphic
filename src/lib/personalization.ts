import { z } from "zod";

export type OptionType = "TEXT" | "IMAGE" | "SELECT" | "COLOR";

export type OptionDef = {
  key: string;
  label: string;
  type: OptionType;
  required: boolean;
  config: Record<string, unknown>;
};

export type UploadInfo = { id: string; width: number | null; height: number | null };

export type PersonalizationValues = Record<string, string>;

export type ValidationOutcome =
  | { ok: true; values: PersonalizationValues; warnings: Record<string, string> }
  | { ok: false; errors: Record<string, string> };

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const asNumber = (v: unknown, fallback: number) => (typeof v === "number" && v > 0 ? v : fallback);
const asStrings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/**
 * Valida y normaliza la personalización enviada por el cliente contra las
 * opciones definidas para el producto. Las claves desconocidas se descartan.
 * Las imágenes de baja resolución no bloquean: generan una advertencia.
 */
export function validatePersonalization(
  options: OptionDef[],
  input: Record<string, unknown>,
  uploads: Map<string, UploadInfo>,
): ValidationOutcome {
  const errors: Record<string, string> = {};
  const warnings: Record<string, string> = {};
  const values: PersonalizationValues = {};

  for (const opt of options) {
    const raw = input[opt.key];
    const value = typeof raw === "string" ? raw.trim() : "";

    if (!value) {
      if (opt.required) errors[opt.key] = `${opt.label} es obligatorio`;
      continue;
    }

    switch (opt.type) {
      case "TEXT": {
        const max = asNumber(opt.config.maxLength, 60);
        if (value.length > max) errors[opt.key] = `${opt.label}: máximo ${max} caracteres`;
        else values[opt.key] = value;
        break;
      }
      case "SELECT": {
        if (!asStrings(opt.config.choices).includes(value)) errors[opt.key] = `${opt.label}: opción no válida`;
        else values[opt.key] = value;
        break;
      }
      case "COLOR": {
        const choices = asStrings(opt.config.choices);
        const valid = choices.length > 0 ? choices.includes(value) : HEX_COLOR.test(value);
        if (!valid) errors[opt.key] = `${opt.label}: color no válido`;
        else values[opt.key] = value;
        break;
      }
      case "IMAGE": {
        const upload = uploads.get(value);
        if (!upload) {
          errors[opt.key] = `${opt.label}: la imagen no existe, súbela de nuevo`;
          break;
        }
        values[opt.key] = value;
        const minW = asNumber(opt.config.minWidth, 0);
        const minH = asNumber(opt.config.minHeight, 0);
        if ((minW && (upload.width ?? 0) < minW) || (minH && (upload.height ?? 0) < minH)) {
          warnings[opt.key] = `La imagen es menor a ${minW}×${minH}px: podría verse pixelada al imprimir.`;
        }
        break;
      }
    }
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, values, warnings };
}

export const optionConfigSchema = z.record(z.string(), z.unknown());
