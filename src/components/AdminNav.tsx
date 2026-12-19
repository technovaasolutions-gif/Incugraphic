import Link from "next/link";
import { adminLogout } from "@/server/actions/admin";

export async function AdminNav() {
  // Sólo se compara la longitud en el servidor; la contraseña nunca llega al navegador.
  const weak = (process.env.ADMIN_PASSWORD ?? "").length < 12;
  return (
    <>
      {weak && (
        <p className="mb-4 rounded-lg border-2 border-ink bg-sun p-3 text-sm" role="alert">
          <b>Tu contraseña de administrador es corta (menos de 12 caracteres).</b> Cámbiala por una larga y única (16 o más caracteres) en la variable{" "}
          <code>ADMIN_PASSWORD</code> de Hostinger y vuelve a desplegar: es lo que protege tu panel.
        </p>
      )}
      <nav aria-label="Administración" className="mb-6 flex flex-wrap items-center gap-4 border-b border-line pb-3 text-sm font-medium">
        <Link href="/admin" className="hover:text-brand">Pedidos</Link>
        <Link href="/admin/productos" className="hover:text-brand">Productos</Link>
        <Link href="/admin/cotizaciones" className="hover:text-brand">Cotizaciones</Link>
        <Link href="/admin/configuracion" className="hover:text-brand">Configuración</Link>
        <form action={adminLogout} className="ml-auto"><button className="text-muted underline">Salir</button></form>
      </nav>
    </>
  );
}
