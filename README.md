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

## Estructura

- `src/lib/` lógica pura y testeada (precios, validación de personalización, estados, sesión).
- `src/server/` acceso a datos, carrito, almacenamiento y Server Actions.
- `src/app/` rutas; `src/components/` UI.
- `prisma/` esquema, migraciones y seed.

## Pendiente antes de producción

- **Pasarela de pago:** hoy el pago es manual (el admin marca "Pagado"). Para Stripe/Mercado Pago/Wompi se implementa otro `PaymentProvider` (`src/server/payments.ts`) y un webhook idempotente.
- **Correos transaccionales** (confirmación y cambios de estado).
- **Almacenamiento:** las imágenes van a disco local (`UPLOAD_DIR`); en Vercel usar S3/Supabase Storage detrás de `src/server/storage.ts`.
- **Textos legales** de `/legal`: son un borrador, deben ser revisados por un asesor legal.
- Cuentas de cliente, mockups reales de producto, tarifas de envío por paquetería.
