# Incugraphic — tienda de productos personalizados

E-commerce para agendas, llaveros, figuras, vasos y tazas personalizados.
Next.js (App Router) · TypeScript · Tailwind · MySQL/MariaDB + Prisma · Zod · Vitest.

## Puesta en marcha

```bash
cp .env.example .env          # ajusta DATABASE_URL (MySQL/MariaDB), ADMIN_PASSWORD y SESSION_SECRET (>= 32 caracteres)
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

## Despliegue en Hostinger (plan Business Web Hosting)

La tienda usa **MySQL** (incluido en el plan) y un servidor Node.js (`Node.js Web App` de hPanel). No requiere PostgreSQL.

1. **Base de datos:** en hPanel → Bases de datos → crea una base MySQL y un usuario. Tu `DATABASE_URL` queda así:
   `mysql://USUARIO:CLAVE@127.0.0.1:3306/NOMBRE_BD` (si la clave tiene caracteres especiales, codifícala con `encodeURIComponent`).
2. **Aplicación:** hPanel → Sitios web → Añadir sitio web → *Aplicación web Node.js* → conecta el repositorio de GitHub (rama `claude/nice-planck-32c434` o la que uses) o sube los archivos.
3. **Comandos:** build `npm run build:hosting` (genera el cliente de Prisma, **aplica las migraciones** y compila **con webpack**), start `npm start`. Se usa webpack porque el servidor de compilación de Hostinger tiene una librería del sistema (glibc) demasiado antigua para el compilador nativo de Next.js; Next.js cae entonces a WebAssembly, que **no admite Turbopack**. En desarrollo y en CI se sigue usando Turbopack, y CI también compila en modo WASM para detectar este problema.
4. **Variables de entorno** (en el panel de la app): `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET` (≥ 32 caracteres aleatorios), `NEXT_PUBLIC_SITE_URL` (tu dominio con https), `NEXT_PUBLIC_WHATSAPP_NUMBER`, y las opcionales de contacto y Stripe. Define también `UPLOAD_DIR` con una ruta **fuera** de la carpeta de la app (por ejemplo `/home/<usuario>/incugraphic-uploads`) para que las imágenes de los clientes no se pierdan al redesplegar.
5. **Datos iniciales:** entra a `/admin` con tu `ADMIN_PASSWORD` y pulsa **Cargar catálogo de ejemplo** (aparece mientras la tienda está vacía; crea categorías, productos, zonas de envío y un cupón). Después edita todo desde **Productos** y **Configuración** (categorías, zonas de envío y cupones). Alternativa por SSH: `npm run db:seed`. El seed sólo crea lo que falta, nunca pisa lo que ya editaste.
6. **Stripe:** registra el webhook `https://TU-DOMINIO/api/webhooks/stripe` (ver sección siguiente).

**Dominio propio:** conecta el dominio en hPanel y, cuando responda, define `NEXT_PUBLIC_SITE_URL=https://tu-dominio.cl` (con https, sin barra final y **sin** `www`) y **redespliega**: esa variable se fija al compilar y de ella salen el sitemap, `robots.txt`, los metadatos y las direcciones de regreso del pago. `www.tu-dominio.cl` redirige solo (308) al dominio sin `www`. Si cambias de dominio, repite el proceso. Comprobación rápida: `https://tu-dominio.cl/sitemap.xml` debe listar direcciones con tu dominio, no con `hostingersite.com`.

Límites a tener en cuenta del plan: 5 sitios Node.js, memoria y procesos compartidos con el resto del hosting, y las peticiones se cortan a los 120 s. La tienda no usa WebSockets ni procesos en segundo plano. Verifica los números vigentes de tu plan en hPanel.

### Diagnóstico

Abre `https://TU-DOMINIO/api/health`: muestra si la base de datos responde, cuántas categorías y productos hay y si faltan variables (`SESSION_SECRET` de 32+ caracteres, `ADMIN_PASSWORD`…), sin revelar ningún valor secreto. Responde 200 si todo está bien y 503 si hay algo que revisar. Si el login muestra «La tienda no está bien configurada», es casi seguro `SESSION_SECRET`.

## Seguridad

Medidas incluidas (y cómo comprobarlas):

- **Panel:** toda página y acción exige sesión (cookie `HttpOnly`, `Secure`, firmada con HMAC). El login limita **fallos por visitante** (5 por 15 min) y enlentece a todos si hay un ataque repartido, pero nadie queda bloqueado desde fuera. Si `ADMIN_PASSWORD` tiene menos de 12 caracteres, el panel lo avisa: **usa 16 o más** (es la defensa principal).
- **Pedidos:** el acceso completo (diseño, pruebas, aprobar, pagar) requiere un **enlace privado con token aleatorio** (`/pedido/N?t=…`). Número + correo sólo muestran el estado. Los pedidos anteriores a este cambio (sin token) siguen accesibles con su correo.
- **Subidas:** sólo PNG/JPG/WebP validados por contenido; se **eliminan los metadatos** (GPS, cámara); ids aleatorios (UUID); límite por visitante y global; tope de espacio total (`UPLOAD_MAX_TOTAL_MB`, 2000 por defecto); los archivos que nadie usa (48 h) y los carritos abandonados (30 días) se borran solos.
- **Robots:** campo trampa y límites de uso en checkout, cotizaciones, carrito, pruebas y consultas de pedidos.
- **Cabeceras:** CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy` (sin referer en `/pedido`), `Permissions-Policy`; sin `X-Powered-By`.
- **IP del visitante:** se toma la **última** entrada de `X-Forwarded-For` (la que añade el proxy; lo que falsifica un atacante queda a la izquierda). Si tu hosting ofrece una cabecera fiable, indícala en `CLIENT_IP_HEADER`. Comprueba que se detecta bien abriendo `/api/health` con sesión de administrador: `clientIp` debe ser **tu** IP.
  Comprobado en Hostinger: la cabecera llega con varias entradas (`X-Forwarded-For: <lo que envíe el cliente>, <IP real>, …`) y la última es siempre la IP real; `X-Real-IP` coincide. Un cliente que falsifica la cabecera no evade los límites.
- **Límites de uso en base de datos** (tabla `RateBucket`): los contadores los comparten todos los procesos de la app y sobreviven a reinicios (Hostinger puede ejecutar varios procesos y apagar la app por inactividad, por eso no se guardan en memoria). Son ventanas fijas; si la base fallara, el límite se omite y queda registrado en el log para no romper la tienda.

Recomendado además: activa la verificación en dos pasos en tu cuenta de Hostinger y de GitHub.

## Pagos con Flow (Chile)

Con `FLOW_API_KEY` y `FLOW_SECRET_KEY`, la página del pedido ofrece **Pagar en línea** (Flow: tarjetas, Webpay, Servipag y los medios que tengas contratados). Sin ellas sólo está el pago por transferencia. Documentación oficial: https://developers.flow.cl

1. **Cuenta de pruebas:** regístrate en https://sandbox.flow.cl, entra a *Mis datos → Integraciones* y copia tu **API Key** y **Secret Key**.
2. **Variables en Hostinger:** `FLOW_API_KEY` y `FLOW_SECRET_KEY` (las de pruebas). Deja `FLOW_ENV` sin definir (por defecto es el ambiente de **pruebas**: no se cobra dinero real). `NEXT_PUBLIC_SITE_URL` debe ser la dirección pública **con https** (Flow rechaza `localhost` y `http`; se fija al compilar, así que tras cambiarla hay que redesplegar).
3. **Probar:** haz un pedido, pulsa **Pagar en línea**, paga en el checkout de pruebas de Flow y vuelve a la tienda: el pedido debe quedar **Pagado**. En `/api/health` (con sesión de admin) `config.flow` debe decir *configurado (ambiente de PRUEBAS)*.
4. **Producción:** con una cuenta de Flow de producción, define `FLOW_API_KEY`/`FLOW_SECRET_KEY` de producción y `FLOW_ENV=production`, y redespliega.

Cómo funciona (y por qué es seguro):
- La app crea la orden con `/payment/create` (firmada con HMAC-SHA256; el monto sale siempre del pedido guardado) y lleva al cliente al checkout de Flow.
- Flow avisa a `/api/webhooks/flow` (POST con `token`) y devuelve al cliente a `/api/flow/return` (acepta GET y POST, porque la documentación no fija cuál usa).
- En ambos casos la app **consulta a Flow el estado real** (`/payment/getStatus`, llamada firmada servidor a servidor) y sólo marca *Pagado* si está pagada **y el monto, la moneda y el número de pedido coinciden exactamente**. Es idempotente: avisos repetidos no duplican nada. El navegador nunca decide si un pedido está pagado.
- Cada intento de pago usa un `commerceOrder` distinto (`<n.º de pedido>-<sufijo>`), de modo que reintentar no choca con un intento anterior.
- Si el cliente paga un pedido que ya estaba cancelado, queda en el log (`[flow] … requiere revisión manual`).

Stripe (abajo) es opcional y no está disponible para cuentas de comercio en Chile según las fuentes consultadas; sólo aparece si defines `STRIPE_SECRET_KEY`.

## Pagos con Stripe

Con `STRIPE_SECRET_KEY` definida, la página del pedido ofrece **Pagar con tarjeta** (Stripe Checkout alojado). Sin ella sólo está el pago manual (transferencia / WhatsApp, el admin marca "Pagado").

1. Define `STRIPE_SECRET_KEY` (modo prueba: `sk_test_…`) y `NEXT_PUBLIC_SITE_URL` (dominio público; Stripe vuelve a él).
2. Registra el webhook `https://<tu-dominio>/api/webhooks/stripe` en el panel de Stripe con los eventos `checkout.session.completed` y `checkout.session.async_payment_succeeded`, y copia su secreto a `STRIPE_WEBHOOK_SECRET`.
3. En local: `stripe listen --forward-to localhost:3000/api/webhooks/stripe` (el CLI imprime el `whsec_…` a usar).

El pedido sólo pasa a *Pagado* por el **webhook** (firma verificada, monto y moneda comparados con el pedido, idempotente). La redirección de vuelta del navegador nunca marca nada como pagado. El monto se calcula siempre en el servidor; la moneda por defecto es **CLP** (sin decimales: se envía tal cual); para monedas con decimales como USD se envía en centavos (×100). Respeta los importes mínimos de Stripe para tu moneda.

## Apariencia

Diseño en blanco y negro (tokens en `src/app/globals.css`, tipografía Poppins autoalojada con `@fontsource`). La portada sigue una estructura de tienda clásica: barra de anuncio, cabecera con buscador, logo centrado y carrito con monto, menú con desplegables por categoría, banner, carruseles de **Ofertas**, **Categorías** y **Productos destacados**, beneficios y pie de página.

- Ofertas: el campo *Precio anterior* del producto (panel admin) activa la insignia de descuento y el precio tachado.
- Moneda y formato regional: por defecto **CLP / es-CL** (`NEXT_PUBLIC_CURRENCY`, `NEXT_PUBLIC_LOCALE` para cambiarlos). Los precios del seed son sólo de ejemplo; ajústalos en `/admin`.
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
