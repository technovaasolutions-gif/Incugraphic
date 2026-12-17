import Link from "next/link";
import { SITE_NAME, WHATSAPP_NUMBER } from "@/lib/config";

export function SiteFooter() {
  return (
    <>
      <footer className="mt-20 border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3">
          <div>
            <p className="font-display text-lg font-extrabold">{SITE_NAME}</p>
            <p className="mt-2 text-muted">Agendas, llaveros, figuras, vasos y tazas personalizados, hechos a tu medida.</p>
          </div>
          <div>
            <p className="font-semibold">Tienda</p>
            <ul className="mt-2 space-y-1 text-muted">
              <li><Link href="/catalogo" className="hover:text-brand">Catálogo</Link></li>
              <li><Link href="/cotizar" className="hover:text-brand">Cotizar una figura</Link></li>
              <li><Link href="/seguimiento" className="hover:text-brand">Seguimiento de pedido</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Información</p>
            <ul className="mt-2 space-y-1 text-muted">
              <li><Link href="/nosotros" className="hover:text-brand">Nosotros y preguntas frecuentes</Link></li>
              <li><Link href="/legal" className="hover:text-brand">Devoluciones, privacidad y términos</Link></li>
            </ul>
          </div>
        </div>
        <p className="border-t border-line py-4 text-center text-xs text-muted">© {new Date().getFullYear()} {SITE_NAME}</p>
      </footer>
      {WHATSAPP_NUMBER && (
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Escríbenos por WhatsApp"
          className="fixed right-4 bottom-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-2xl text-white shadow-lg hover:scale-105"
        >
          💬
        </a>
      )}
    </>
  );
}
