import type { Metadata } from "next";

export const metadata: Metadata = { title: "Seguimiento de pedido" };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-display text-3xl font-extrabold">Seguimiento de pedido</h1>
      <p className="mt-2 text-muted">Ingresa el número de tu pedido y el correo con el que compraste para ver su estado. Para ver tu diseño y aprobar pruebas usa el enlace privado que recibiste al hacer el pedido.</p>
      <form action="/seguimiento/ir" className="mt-6 space-y-4">
        <div>
          <label htmlFor="number" className="label">Número de pedido</label>
          <input id="number" name="number" inputMode="numeric" required pattern="[0-9]+" className="field" />
        </div>
        <div>
          <label htmlFor="e" className="label">Correo</label>
          <input id="e" name="e" type="email" required className="field" />
        </div>
        <button className="btn btn-primary w-full">Ver pedido</button>
      </form>
    </div>
  );
}
