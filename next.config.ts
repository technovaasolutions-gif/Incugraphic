import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

// Dominio canónico, tomado de NEXT_PUBLIC_SITE_URL al compilar. Si es un dominio propio sin "www" (no localhost, IP ni
// la dirección temporal de Hostinger), "www.<dominio>" redirige a él para no duplicar el sitio ante los buscadores.
const canonicalHost = (() => {
  try {
    const h = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "").hostname;
    const isIp = /^[0-9.]+$/.test(h) || h.includes(":");
    return h && !h.startsWith("www.") && h.includes(".") && !isIp && !h.endsWith("hostingersite.com") ? h : null;
  } catch {
    return null;
  }
})();

// CSP: en desarrollo se omite porque React necesita eval; en producción restringe de dónde puede cargar la página.
// 'unsafe-inline' en scripts es necesario para la hidratación de Next.js sin nonces; la defensa contra XSS
// descansa en que React escapa todo el contenido y en que no hay HTML de usuarios sin escapar.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return canonicalHost
      ? [{ source: "/:path*", has: [{ type: "host" as const, value: `www.${canonicalHost}` }], destination: `https://${canonicalHost}/:path*`, permanent: true }]
      : [];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          ...(isProd ? [{ key: "Content-Security-Policy", value: csp }] : []),
        ],
      },
      // Las direcciones de pedido llevan una clave privada: nunca deben salir en el Referer ni quedar en caché.
      { source: "/pedido/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
