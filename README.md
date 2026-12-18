# Incugraphic — tienda de productos personalizados

E-commerce para agendas, llaveros, figuras, vasos y tazas personalizados.
Next.js (App Router) · TypeScript · Tailwind · PostgreSQL + Prisma · Zod · Vitest.

## Puesta en marcha

```bash
cp .env.example .env          # ajusta DATABASE_URL, ADMIN_PASSWORD y SESSION_SECRET (>= 32 caracteres)
npm install
npx prisma migrate deploy     # crea las tablas
npm run db:seed               # catálogo, zonas de envío y cupón de ejemplo (BIENVENIDO10)
npm run dev
```

Panel de administración: `/admin` (contraseña = `ADMIN_PASSWORD`).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run lint` / `typecheck` / `test` | ESLint, TypeScript, Vitest |
| `npm run build` | Genera el cliente de Prisma y compila |
| `npm run db:migrate` | Nueva migración en desarrollo |

## Cómo funciona

1. El cliente personaliza un producto (texto, imagen, selección, color) con vista previa referencial.
2. Checkout como invitado: el servidor **recalcula precios y revalida la personalización** (no confía en el navegador).
3. Pedido `PENDING_PAYMENT` → el admin confirma el pago → `IN_DESIGN` → sube la prueba → `AWAITING_APPROVAL`.
4. El cliente aprueba la prueba en `/pedido/<n>?e=<correo>` → `IN_PRODUCTION` → `SHIPPED` → `DELIVERED`.
5. Las figuras se piden por cotización (`/cotizar`).

## Pagos con Stripe

Con `STRIPE_SECRET_KEY` definida, la página del pedido ofrece **Pagar con tarjeta** (Stripe Checkout alojado). Sin ella sólo está el pago manual (transferencia / WhatsApp, el admin marca "Pagado").

1. Define `STRIPE_SECRET_KEY` (modo prueba: `sk_test_…`) y `NEXT_PUBLIC_SITE_URL` (dominio público; Stripe vuelve a él).
2. Registra el webhook `https://<tu-dominio>/api/webhooks/stripe` en el panel de Stripe con los eventos `checkout.session.completed` y `checkout.session.async_payment_succeeded`, y copia su secreto a `STRIPE_WEBHOOK_SECRET`.
3. En local: `stripe listen --forward-to localhost:3000/api/webhooks/stripe` (el CLI imprime el `whsec_…` a usar).

El pedido sólo pasa a *Pagado* por el **webhook** (firma verificada, monto y moneda comparados con el pedido, idempotente). La redirección de vuelta del navegador nunca marca nada como pagado. El monto se calcula siempre en el servidor; para COP se envía en centavos (×100) y para monedas sin decimales (JPY, CLP…) tal cual. Respeta los importes mínimos de Stripe para tu moneda.

## Apariencia

Diseño en blanco y negro (tokens en `src/app/globals.css`, tipografía Poppins autoalojada con `@fontsource`). La portada sigue una estructura de tienda clásica: barra de anuncio, cabecera con buscador, logo centrado y carrito con monto, menú con desplegables por categoría, banner, carruseles de **Ofertas**, **Categorías** y **Productos destacados**, beneficios y pie de página.

- Ofertas: el campo *Precio anterior* del producto (panel admin) activa la insignia de descuento y el precio tachado.
- Los textos del banner están en `src/components/HeroSlider.tsx`; el mensaje de la barra superior en `NEXT_PUBLIC_ANNOUNCEMENT`.
- Datos de contacto y redes (`NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL`) sólo se muestran si se definen.
- Aún no hay fotos reales de producto: se muestran marcadores en escala de grises hasta que se suban imágenes.

## Estructura

- `src/lib/` lógica pura y testeada (precios, validación de personalización, estados, sesión).
- `src/server/` acceso a datos, carrito, almacenamiento y Server Actions.
- `src/app/` rutas; `src/components/` UI.
- `prisma/` esquema, migraciones y seed.

## Pendiente antes de producción

- **Probar Stripe de extremo a extremo** con claves reales de modo prueba (ver sección Stripe).
- **Correos transaccionales** (confirmación y cambios de estado).
- **Almacenamiento:** las imágenes van a disco local (`UPLOAD_DIR`); en Vercel usar S3/Supabase Storage detrás de `src/server/storage.ts`.
- **Textos legales** de `/legal`: son un borrador, deben ser revisados por un asesor legal.
- Cuentas de cliente, mockups reales de producto, tarifas de envío por paquetería.
