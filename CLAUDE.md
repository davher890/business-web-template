# Plantilla de webs para pequeños comercios

## Negocio
- Webs para pequeños comercios de barrio (peluquerías, barberías, bares, restaurantes, carnicerías…) de Las Tablas (Madrid), vendidas como freelance.
- Una sola plantilla reutilizable, distribuida como **paquete npm desde GitHub** (integración de Astro `business-web-template`, repo público `davher890/business-web-template`, esta carpeta).
- **Cada cliente = repo privado aparte con SOLO datos** (`src/data/negocio*.json`, `public/fotos/`) que depende de `git+https://github.com/davher890/business-web-template.git#semver:^1.0.0`. Repos de cliente: carpetas hermanas `../<comercio>-web`, topic de GitHub `business-web-cliente`.
- Funcionalidad (datos, idiomas, SEO, legales, formulario, panel) y diseño POR DEFECTO: aquí en `plantilla/`. Luego versión semver + tag `vX.Y.Z` + `scripts/actualizar-clientes.sh` (ver README, "Publicar una versión").
- Diseño PROPIO de cada web: en su repo (`src/styles/web.css`, y si hace falta `src/components/<X>.astro` o `src/vistas/<X>.astro`, mismas rutas que en `plantilla/`). Lo resuelve `plantilla/theme.mjs`: la plantilla importa lo sobrescribible como `@tema/…` y lo interno como `@plantilla/…` (nunca rutas relativas en components/vistas/layouts, para que se puedan copiar). Todo el CSS de la plantilla (global.css y cada `<style>` de componentes) va dentro de `@layer plantilla { … }` para que el `web.css` del cliente (sin capa) gane siempre. `ctx(Astro)` es el contrato con los componentes del cliente: cambiarlo de forma incompatible = versión mayor.
- Clientes nuevos: `scripts/nuevo-cliente.sh <nombre>-web "Nombre"` (usa `starter/`).
- Paquetes (`web.paquete` en el JSON):
  - `basico`: una sola página (index) con secciones y navegación por anclas (`#servicios`, `#galeria`…).
  - `negocio`: además páginas propias `servicios`, `galeria`, `contacto`; la navegación enlaza a páginas.
- Tarifas: Básico 290 €, Negocio 490 €, mantenimiento 90 €/año (dominio, alojamiento y hasta 10 cambios/año).
- Material comercial (correo de captación, tarifas) en el repo privado aparte `davher890/business-web-sales` (carpeta hermana `../business-web-sales`), no en esta plantilla.

## Stack (decidido, no cambiar)
- Astro 5, salida estática. CSS propio con variables CSS (sin Tailwind). Mínimas dependencias (solo `astro`, como peerDependency). Sin JS salvo lo imprescindible.
- Requiere Node >= 18.20.8 (recomendado 22). En esta máquina el Node del sistema es antiguo: usar `/opt/homebrew/opt/node@22/bin` en el PATH.
- Despliegue: Cloudflare Pages (gratis), NO Workers (el asistente de "Create application" crea un Worker por defecto; hay que usar el enlace "Looking to deploy Pages?"). Build `npm run build`, salida `dist`, variable `NODE_VERSION=22`.
- Este repo es también la **demo** (un cliente más: `astro.config.mjs` importa `./integracion.mjs`; datos en `src/data/`, fotos en `public/fotos/`), publicada en https://business-web-template-3nu.pages.dev.
- Formulario: Web3Forms (POST HTML a `https://api.web3forms.com/submit`, `access_key` oculto, casilla de privacidad obligatoria, honeypot `botcheck`, redirección a `/gracias`).
- Estadísticas: Cloudflare Web Analytics, solo si `analytics.cloudflareToken` no está vacío.
- Panel de administración opcional (`/admin`, solo si `negocio.json` tiene `admin`): Supabase (Auth + REST con `fetch`, sin `supabase-js`), todo en el esquema de Postgres `web` (tablas en inglés `web.sites`, `web.admins`, `web.deploy_hooks`; expuesto en la Data API). El cliente edita un borrador; "Publicar" (RPC `web.publish`) copia `draft` a `published` y llama al deploy hook de Cloudflare con `pg_net`. La integración (`plantilla/admin/build.mjs`) lee `web.published_content` al compilar y lo aplica sobre el JSON del repo (en `cacheDir/negocio-panel/`, alias `@negocio`); si falla en `build`, la compilación falla a propósito. Campos editables: SOLO `plantilla/admin/fields.mjs`. Llamadas a Supabase: SOLO `plantilla/admin/supabase.mjs` (no hacer fetch a Supabase en ningún otro sitio). Esquema: `supabase/schema.sql`. Alta: `node --env-file=.env scripts/admin-setup.mjs` (`.env` local con `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`; no mostrar nunca sus valores). Código del panel (`plantilla/admin/`, `admin.astro`, `scripts/admin-setup.mjs`, `supabase/schema.sql`) en inglés: identificadores, comentarios y nombres de tablas; lo que ve el cliente, en español. Nunca la secret/service_role key en el navegador, en repos ni en el chat.
- Prohibido: WordPress, Vercel, Netlify, Tailwind, integraciones de Astro innecesarias.

## Convenciones
- TODO el contenido del cliente vive en `src/data/negocio.json` (o, con panel activo, sus textos en Supabase). Nunca escribir textos del cliente en los componentes. Textos del cliente en HTML siempre escapados (nada de `set:html`/`innerHTML` con ellos; JSON en `<script>` con `<` → `\u003c`).
- Acceso a datos: en componentes `const { n, c, t, ruta, … } = ctx(Astro)` de `plantilla/lib/negocio.ts` (datos del idioma de la página ya traducidos + textos de interfaz `t` + helpers). Fuera de páginas, `contexto()` (idioma principal). Nunca importar el JSON directamente en componentes.
- Idiomas: `web.idiomas` (el primero sin prefijo, el resto en `/<idioma>/…`). Traducciones del cliente en `src/data/negocio.<idioma>.json` (se mezclan sobre el original: objetos por clave, listas por posición). Textos de interfaz en `plantilla/i18n/textos.ts`. Cada página vive en `plantilla/vistas/` y tiene dos rutas finas: `plantilla/rutas/x.astro` y `plantilla/rutas/[idioma]/x.astro`. Legales y 404 solo en el idioma principal (`traducible={false}`).
- `integracion.mjs` (hook `astro:config:setup`): lee `negocio.json` del cliente con `fs` para fijar `site`, define el alias Vite `@negocio` → `src/data` del cliente, `ssr.noExternal` del paquete e inyecta todas las rutas de `plantilla/rutas/` con `injectRoute`. Si añades una página, añádela a `RUTAS` en `integracion.mjs`.
- `package.json` → `files: [integracion.mjs, plantilla/]`: la demo, `starter/` y `scripts/` no se instalan en los clientes.
- `web.muestra: true` = web de muestra para captar un cliente: banda "Web de muestra… no es la web oficial", `noindex` en todas las páginas y `robots.txt` con `Disallow: /`. Poner a `false` al entregar.
- Secciones opcionales (carta, galería, reservas, redes, destacados…): si están vacías no se pintan.
- `plantilla/rutas/404.astro` es obligatorio: sin `404.html`, Pages devuelve la portada con 200 en URLs inexistentes.
- `sitemap.xml` y `robots.txt` son endpoints propios en `plantilla/rutas/` (sin `@astrojs/sitemap`).
- Páginas legales (`aviso-legal`, `privacidad`) se generan desde `legal`; son plantillas genéricas que hay que revisar por cliente.
- JSON-LD LocalBusiness se genera en el layout desde el JSON (`negocio.tipoSchema`, `horarioSchema`).
- Diseño y aspecto (cambios en `plantilla/` o el `estilo` de un cliente): seguir `docs/estetica.md` (guía estética contra el diseño genérico, adaptada a este stack).
- Mobile-first, accesible (lang="es", foco visible, alt en imágenes, contraste), imágenes `loading="lazy"` salvo la portada.
- Textos y README en español. Nunca usar datos de comercios reales en el ejemplo.
