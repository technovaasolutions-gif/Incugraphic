"use client";

import { useActionState, useState } from "react";
import { placeOrder, type CheckoutState } from "@/server/actions/checkout";
import { formatMoney } from "@/lib/money";

type Zone = { id: string; name: string; price: number; freeOver: number | null };

export function CheckoutForm({ zones, subtotal }: { zones: Zone[]; subtotal: number }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, null);
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const zone = zones.find((z) => z.id === zoneId);
  const ship = zone ? (zone.freeOver !== null && subtotal >= zone.freeOver ? 0 : zone.price) : 0;
  const fe = state?.fieldErrors ?? {};

  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} className="field" aria-invalid={!!fe[name]} {...props} />
      {fe[name] && <p className="err" role="alert">{fe[name]}</p>}
    </div>
  );

  return (
    <form action={action} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>No llenes este campo<input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
        </div>
        <h2 className="font-display text-xl font-bold">Tus datos</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {input("customerName", "Nombre completo", { autoComplete: "name", required: true })}
          {input("customerEmail", "Correo", { type: "email", autoComplete: "email", required: true })}
          {input("customerPhone", "Teléfono / WhatsApp", { type: "tel", autoComplete: "tel", required: true })}
          {input("city", "Ciudad", { autoComplete: "address-level2", required: true })}
        </div>
        {input("address", "Dirección de entrega", { autoComplete: "street-address", required: true })}
        <div>
          <label htmlFor="notes" className="label">Notas (opcional)</label>
          <textarea id="notes" name="notes" rows={3} maxLength={500} className="field" />
        </div>
        <fieldset>
          <legend className="label">Envío</legend>
          <div className="space-y-2">
            {zones.map((z) => (
              <label key={z.id} className="card flex cursor-pointer items-center justify-between p-3 text-sm">
                <span className="flex items-center gap-2">
                  <input type="radio" name="zoneId" value={z.id} checked={zoneId === z.id} onChange={() => setZoneId(z.id)} />
                  {z.name}
                </span>
                <span>{z.freeOver !== null && subtotal >= z.freeOver ? "Gratis" : formatMoney(z.price)}</span>
              </label>
            ))}
          </div>
          {fe.zoneId && <p className="err">{fe.zoneId}</p>}
        </fieldset>
      </div>

      <aside className="card h-fit space-y-3 p-5">
        <h2 className="font-display text-lg font-bold">Resumen</h2>
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatMoney(subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span>Envío</span><span>{ship === 0 ? "Gratis" : formatMoney(ship)}</span></div>
        <div>
          <label htmlFor="couponCode" className="label">Cupón</label>
          <input id="couponCode" name="couponCode" className="field uppercase" autoComplete="off" />
          {fe.couponCode && <p className="err" role="alert">{fe.couponCode}</p>}
          <p className="mt-1 text-xs text-muted">El descuento se calcula al confirmar el pedido.</p>
        </div>
        <p className="border-t border-line pt-3 text-xs text-muted">
          Al confirmar aceptas los <a href="/legal" target="_blank" className="underline">términos y la política de devoluciones</a>:
          los productos personalizados no admiten cambio ni devolución salvo defectos de fabricación.
        </p>
        {state?.error && <p className="err" role="alert">{state.error}</p>}
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Confirmando…" : "Confirmar pedido"}</button>
      </aside>
    </form>
  );
}
