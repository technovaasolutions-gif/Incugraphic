import Link from "next/link";
import { CONTACT_EMAIL, FACEBOOK_URL, INSTAGRAM_URL, SITE_NAME, WHATSAPP_NUMBER } from "@/lib/config";
import { isStripeConfigured } from "@/server/stripe";
import { isFlowConfigured } from "@/server/flow";
import { FloatingButtons } from "./FloatingButtons";
import { ChatIcon, FacebookIcon, InstagramIcon, ProofIcon, TruckIcon } from "./Icons";

const BENEFITS = [
  { icon: TruckIcon, title: "Envíos a todo el país", text: "Despachamos tu pedido a tu ciudad." },
  { icon: ProofIcon, title: "Aprueba tu prueba de diseño", text: "Sólo producimos cuando tú lo apruebas." },
  { icon: ChatIcon, title: "Atención personalizada", text: "Resolvemos tus dudas por WhatsApp." },
];

export function SiteFooter() {
  const col = "text-xs font-bold tracking-[0.2em] uppercase";
  const link = "hover:underline underline-offset-4";

  return (
    <>
      <section aria-label="Beneficios" className="mt-20 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-center sm:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex flex-col items-center">
              <Icon className="h-10 w-10" />
              <h3 className="mt-3 text-sm font-bold tracking-wide uppercase">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-2xl font-extrabold tracking-[0.14em] uppercase">Incugraphic</p>
            <p className="mt-4 max-w-xs text-white/70">Agendas, llaveros, figuras, vasos y tazas personalizados, hechos a tu medida.</p>
          </div>
          <div>
            <p className={col}>Página</p>
            <ul className="mt-4 space-y-2 text-white/80">
              <li><Link className={link} href="/">Inicio</Link></li>
              <li><Link className={link} href="/catalogo">Catálogo</Link></li>
              <li><Link className={link} href="/catalogo?ofertas=1">Ofertas</Link></li>
              <li><Link className={link} href="/carrito">Carrito</Link></li>
              <li><Link className={link} href="/seguimiento">Seguimiento de pedido</Link></li>
              <li><Link className={link} href="/nosotros">Nosotros y preguntas frecuentes</Link></li>
              <li><Link className={link} href="/legal">Devoluciones, privacidad y términos</Link></li>
            </ul>
          </div>
          <div>
            <p className={col}>Contacto</p>
            <ul className="mt-4 space-y-2 text-white/80">
              {WHATSAPP_NUMBER && <li><a className={link} href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">WhatsApp +{WHATSAPP_NUMBER}</a></li>}
              {CONTACT_EMAIL && <li><a className={link} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>}
              <li><Link className={link} href="/cotizar">Cotizar una figura</Link></li>
            </ul>
          </div>
          <div>
            <p className={col}>Medios de pago</p>
            <ul className="mt-4 space-y-2 text-white/80">
              {isFlowConfigured() && <li>Tarjetas, Webpay y más (vía Flow)</li>}
              {isStripeConfigured() && <li>Tarjeta de crédito y débito</li>}
              <li>Transferencia bancaria</li>
            </ul>
            <p className={`${col} mt-8`}>Envíos a todo el país</p>
            <p className="mt-3 text-white/80">Despachamos tu pedido a tu ciudad.</p>
            {(INSTAGRAM_URL || FACEBOOK_URL) && (
              <div className="mt-6 flex items-center gap-4">
                <span className={col}>Síguenos</span>
                {FACEBOOK_URL && <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><FacebookIcon /></a>}
                {INSTAGRAM_URL && <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><InstagramIcon /></a>}
              </div>
            )}
          </div>
        </div>
        <p className="border-t border-white/15 py-4 text-center text-xs text-white/60">© {new Date().getFullYear()} {SITE_NAME}. Todos los derechos reservados.</p>
      </footer>
      <FloatingButtons whatsapp={WHATSAPP_NUMBER} />
    </>
  );
}
