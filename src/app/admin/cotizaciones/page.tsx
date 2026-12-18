import type { Metadata } from "next";
import { db } from "@/lib/db";
import { asStringArray } from "@/lib/json";
import { requireAdmin } from "@/server/admin-auth";
import { updateQuote } from "@/server/actions/admin";
import { AdminNav } from "@/components/AdminNav";

export const metadata: Metadata = { title: "Cotizaciones", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminQuotes() {
  await requireAdmin();
  const quotes = await db.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="max-w-3xl">
      <AdminNav />
      <h1 className="font-display text-2xl font-extrabold">Cotizaciones</h1>
      <div className="mt-4 space-y-4">
        {quotes.map((q) => (
          <form key={q.id} action={updateQuote} className="card space-y-2 p-4 text-sm">
            <input type="hidden" name="id" value={q.id} />
            <p><b>{q.name}</b> · {q.email} · {q.phone} · {q.createdAt.toLocaleDateString("es-CO")}</p>
            <p className="whitespace-pre-wrap">{q.description}</p>
            {asStringArray(q.uploadIds).map((u) => <a key={u} href={`/api/files/${u}`} target="_blank" rel="noopener noreferrer" className="block text-brand-dark underline">Ver imagen de referencia</a>)}
            <label className="label" htmlFor={`r-${q.id}`}>Respuesta / notas</label>
            <textarea id={`r-${q.id}`} name="response" defaultValue={q.response} rows={2} className="field" />
            <div className="flex items-center gap-2">
              <select name="status" defaultValue={q.status} className="field !w-auto" aria-label="Estado"><option value="NEW">Nueva</option><option value="QUOTED">Cotizada</option><option value="CLOSED">Cerrada</option></select>
              <button className="btn btn-ghost !py-1.5">Guardar</button>
            </div>
          </form>
        ))}
        {quotes.length === 0 && <p className="text-muted">No hay solicitudes.</p>}
      </div>
    </div>
  );
}
