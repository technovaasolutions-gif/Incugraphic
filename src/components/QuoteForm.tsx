"use client";

import { useActionState, useState } from "react";
import { requestQuote, type QuoteState } from "@/server/actions/quote";

export function QuoteForm({ productId }: { productId?: string }) {
  const [state, action, pending] = useActionState<QuoteState, FormData>(requestQuote, null);
  const [uploadId, setUploadId] = useState("");
  const [msg, setMsg] = useState("");
  const fe = state?.fieldErrors ?? {};

  async function onFile(file?: File) {
    if (!file) return;
    setMsg("Subiendo…");
    const body = new FormData();
    body.set("file", file);
    const res = await fetch("/api/upload", { method: "POST", body });
    const json = await res.json();
    if (res.ok) { setUploadId(json.id); setMsg("✓ Imagen adjunta"); } else { setUploadId(""); setMsg(json.error ?? "No se pudo subir"); }
  }

  if (state?.ok) {
    return (
      <div className="card p-6" role="status">
        <p className="font-display text-xl font-bold">¡Recibimos tu solicitud!</p>
        <p className="mt-1 text-muted">Te responderemos con la cotización por correo o WhatsApp.</p>
      </div>
    );
  }

  const f = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} className="field" required {...props} />
      {fe[name] && <p className="err" role="alert">{fe[name]}</p>}
    </div>
  );

  return (
    <form action={action} className="space-y-4">
      {productId && <input type="hidden" name="productId" value={productId} />}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>No llenes este campo<input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      <input type="hidden" name="uploadId" value={uploadId} />
      {f("name", "Nombre", { autoComplete: "name" })}
      {f("email", "Correo", { type: "email", autoComplete: "email" })}
      {f("phone", "Teléfono / WhatsApp", { type: "tel", autoComplete: "tel" })}
      <div>
        <label htmlFor="description" className="label">Describe tu figura</label>
        <textarea id="description" name="description" rows={5} required maxLength={2000} className="field"
          placeholder="Tamaño aproximado, personaje o referencia, material, cantidad, fecha en que la necesitas…" />
        {fe.description && <p className="err" role="alert">{fe.description}</p>}
      </div>
      <div>
        <label htmlFor="ref" className="label">Imagen de referencia (opcional)</label>
        <input id="ref" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files?.[0])} className="field" />
        {msg && <p className="mt-1 text-sm text-muted" role="status">{msg}</p>}
      </div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}
