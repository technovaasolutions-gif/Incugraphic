"use client";

import { useState } from "react";
import { attachProof } from "@/server/actions/admin";

export function ProofUploader({ itemId }: { itemId: string }) {
  const [uploadId, setUploadId] = useState("");
  const [msg, setMsg] = useState("");

  async function onFile(file?: File) {
    if (!file) return;
    setMsg("Subiendo…");
    const body = new FormData();
    body.set("file", file);
    const res = await fetch("/api/upload", { method: "POST", body });
    const json = await res.json();
    if (res.ok) { setUploadId(json.id); setMsg("✓ Lista para enviar"); } else { setUploadId(""); setMsg(json.error ?? "Error"); }
  }

  return (
    <form action={attachProof} className="mt-3 flex flex-wrap items-center gap-3">
      <input type="hidden" name="itemId" value={itemId} />
      <input type="hidden" name="uploadId" value={uploadId} />
      <label className="sr-only" htmlFor={`proof-${itemId}`}>Archivo de prueba</label>
      <input id={`proof-${itemId}`} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onFile(e.target.files?.[0])} className="field !w-auto" />
      <button className="btn btn-primary !py-1.5" disabled={!uploadId}>Enviar prueba al cliente</button>
      {msg && <span className="text-sm text-muted" role="status">{msg}</span>}
    </form>
  );
}
