import type { Metadata } from "next";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
import "./globals.css";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — Productos personalizados`, template: `%s | ${SITE_NAME}` },
  description: "Agendas, llaveros, figuras, vasos y tazas personalizados. Diseña, aprueba tu prueba y recíbelo en casa.",
  openGraph: { type: "website", siteName: SITE_NAME, locale: "es_CL" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <SiteHeader />
        <main className="mx-auto max-w-6xl px-4 py-8" id="contenido">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
