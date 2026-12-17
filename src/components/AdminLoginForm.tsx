"use client";

import { useActionState } from "react";
import { adminLogin, type LoginState } from "@/server/actions/admin";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(adminLogin, null);
  return (
    <form action={action} className="mx-auto mt-10 max-w-sm space-y-4">
      <h1 className="font-display text-2xl font-extrabold">Administración</h1>
      <div>
        <label htmlFor="password" className="label">Contraseña</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>Entrar</button>
    </form>
  );
}
