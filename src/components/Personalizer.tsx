"use client";

import { useActionState, useMemo, useState } from "react";
import { addToCart, type AddToCartState } from "@/server/actions/cart";
import { formatMoney } from "@/lib/money";

export type PersonalizerProps = {
  productId: string;
  categorySlug: string;
  basePrice: number;
  variants: { id: string; name: string; priceDelta: number }[];
  options: { key: string; label: string; type: "TEXT" | "IMAGE" | "SELECT" | "COLOR"; required: boolean; config: Record<string, unknown> }[];
};

type Uploaded = { id: string; width: number; height: number; url: string };

// Proporción aproximada del área imprimible por categoría, sólo para la vista previa.
const ASPECT: Record<string, string> = {
  agendas: "3 / 4", llaveros: "1 / 1", vasos: "3 / 4", tazas: "2 / 1", figuras: "1 / 1",
};

export function Personalizer({ productId, categorySlug, basePrice, variants, options }: PersonalizerProps) {
  const [state, action, pending] = useActionState<AddToCartState, FormData>(addToCart, null);
  const [variantId, setVariantId] = useState(variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const [values, setValues] = useState<Record<string, string>>({});
  const [uploads, setUploads] = useState<Record<string, Uploaded>>({});
  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<string | null>(null);

  const unit = basePrice + (variants.find((v) => v.id === variantId)?.priceDelta ?? 0);
  const set = (key: string, v: string) => setValues((s) => ({ ...s, [key]: v }));

  async function onFile(key: string, file: File | undefined) {
    if (!file) return;
    setUploadError((e) => ({ ...e, [key]: "" }));
    setUploading(key);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "No se pudo subir la imagen");
      setUploads((u) => ({ ...u, [key]: { id: json.id, width: json.width, height: json.height, url: `/api/files/${json.id}` } }));
      set(key, json.id);
    } catch (e) {
      setUploadError((er) => ({ ...er, [key]: e instanceof Error ? e.message : "Error al subir" }));
    } finally {
      setUploading(null);
    }
  }

  const textOpt = options.find((o) => o.type === "TEXT");
  const imageOpt = options.find((o) => o.type === "IMAGE");
  const previewImage = imageOpt ? uploads[imageOpt.key] : undefined;
  const inkColor = useMemo(() => {
    const c = options.find((o) => o.type === "COLOR");
    return c && values[c.key] ? values[c.key] : "#0a0a0a";
  }, [options, values]);

  return (
    <form action={action} className="grid gap-8 md:grid-cols-2">
      <input type="hidden" name="productId" value={productId} />

      <div>
        <div
          className="mx-auto flex w-full max-w-sm flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border-2 border-dashed border-line bg-white p-4"
          style={{ aspectRatio: ASPECT[categorySlug] ?? "1 / 1" }}
          aria-label="Vista previa referencial"
        >
          {previewImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewImage.url} alt="Tu imagen" className="max-h-[70%] max-w-full object-contain" />
          )}
          {textOpt && (
            <p className="font-display max-w-full text-center text-2xl font-extrabold break-words" style={{ color: inkColor }}>
              {values[textOpt.key] || "Tu texto aquí"}
            </p>
          )}
          {!textOpt && !previewImage && <p className="text-sm text-muted">Sube tu imagen para verla aquí</p>}
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          Vista previa referencial. Te enviaremos una prueba de diseño para aprobar antes de producir.
        </p>
      </div>

      <div className="space-y-5">
        {variants.length > 0 && (
          <fieldset>
            <legend className="label">Opción</legend>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => (
                <label key={v.id} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${variantId === v.id ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
                  <input type="radio" name="variantId" value={v.id} checked={variantId === v.id} onChange={() => setVariantId(v.id)} className="sr-only" />
                  {v.name}{v.priceDelta > 0 && ` (+${formatMoney(v.priceDelta)})`}
                </label>
              ))}
            </div>
            {state?.fieldErrors?.variantId && <p className="err">{state.fieldErrors.variantId}</p>}
          </fieldset>
        )}

        {options.map((o) => {
          const id = `opt_${o.key}`;
          const err = state?.fieldErrors?.[o.key] || uploadError[o.key];
          const choices = Array.isArray(o.config.choices) ? (o.config.choices as string[]) : [];
          return (
            <div key={o.key}>
              <label htmlFor={id} className="label">{o.label}{o.required && <span className="text-brand"> *</span>}</label>
              {o.type === "TEXT" && (
                <input id={id} name={id} maxLength={Number(o.config.maxLength) || 60} value={values[o.key] ?? ""}
                  onChange={(e) => set(o.key, e.target.value)} className="field" required={o.required} />
              )}
              {o.type === "SELECT" && (
                <select id={id} name={id} value={values[o.key] ?? ""} onChange={(e) => set(o.key, e.target.value)} className="field" required={o.required}>
                  <option value="">{o.required ? "Elige una opción" : "Sin preferencia"}</option>
                  {choices.map((c) => <option key={c}>{c}</option>)}
                </select>
              )}
              {o.type === "COLOR" && (
                choices.length ? (
                  <select id={id} name={id} value={values[o.key] ?? ""} onChange={(e) => set(o.key, e.target.value)} className="field">
                    <option value="">Sin preferencia</option>
                    {choices.map((c) => <option key={c}>{c}</option>)}
                  </select>
                ) : (
                  <input id={id} name={id} type="color" value={values[o.key] || "#0a0a0a"} onChange={(e) => set(o.key, e.target.value)} className="h-10 w-20 rounded border border-line" />
                )
              )}
              {o.type === "IMAGE" && (
                <>
                  <input id={`${id}_file`} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(o.key, e.target.files?.[0])}
                    className="field file:mr-3 file:rounded-full file:border-0 file:bg-sun/60 file:px-3 file:py-1" />
                  <input type="hidden" name={id} value={values[o.key] ?? ""} />
                  {uploading === o.key && <p className="mt-1 text-sm text-muted">Subiendo…</p>}
                  {uploads[o.key] && (() => {
                    const u = uploads[o.key];
                    const minW = Number(o.config.minWidth) || 0;
                    const minH = Number(o.config.minHeight) || 0;
                    const low = u.width < minW || u.height < minH;
                    return (
                      <p className={`mt-1 text-sm ${low ? "text-ink font-medium" : "text-teal"}`} role="status">
                        {low ? `⚠ ${u.width}×${u.height}px: recomendamos al menos ${minW}×${minH}px para que no se vea pixelada.` : `✓ ${u.width}×${u.height}px, buena calidad.`}
                      </p>
                    );
                  })()}
                  <p className="mt-1 text-xs text-muted">PNG, JPG o WebP, hasta 8 MB.</p>
                </>
              )}
              {err && <p className="err" role="alert">{err}</p>}
            </div>
          );
        })}

        <div>
          <label htmlFor="quantity" className="label">Cantidad</label>
          <input id="quantity" name="quantity" type="number" min={1} max={500} value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="field w-28" />
        </div>

        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-sm text-muted">Total del producto</span>
          <span className="font-display text-2xl font-extrabold">{formatMoney(unit * qty)}</span>
        </div>
        {state?.error && <p className="err" role="alert">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending || uploading !== null}>
          {pending ? "Agregando…" : "Agregar al carrito"}
        </button>
      </div>
    </form>
  );
}
