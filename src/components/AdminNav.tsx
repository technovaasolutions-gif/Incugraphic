import Link from "next/link";
import { adminLogout } from "@/server/actions/admin";

export function AdminNav() {
  return (
    <nav aria-label="Administración" className="mb-6 flex flex-wrap items-center gap-4 border-b border-line pb-3 text-sm font-medium">
      <Link href="/admin" className="hover:text-brand">Pedidos</Link>
      <Link href="/admin/productos" className="hover:text-brand">Productos</Link>
      <Link href="/admin/cotizaciones" className="hover:text-brand">Cotizaciones</Link>
      <Link href="/admin/configuracion" className="hover:text-brand">Configuración</Link>
      <form action={adminLogout} className="ml-auto"><button className="text-muted underline">Salir</button></form>
    </nav>
  );
}
