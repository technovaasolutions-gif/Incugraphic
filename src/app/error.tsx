"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="font-display text-2xl font-extrabold">Algo salió mal</h1>
      <p className="mt-2 text-muted">No pudimos cargar esta página. Intenta de nuevo; si el problema continúa, avísanos.</p>
      {error.digest && <p className="mt-2 text-xs text-muted">Código de error: {error.digest}</p>}
      <button type="button" onClick={reset} className="btn btn-primary mt-6">Reintentar</button>
    </div>
  );
}
