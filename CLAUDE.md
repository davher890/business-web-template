# Plantilla de webs para pequeños comercios

## Negocio
- Webs para pequeños comercios de barrio (peluquerías, barberías, bares, restaurantes, carnicerías…) de Las Tablas (Madrid), vendidas como freelance.
- Una sola plantilla reutilizable: cada cliente = mismo código + su `src/data/negocio.json` + sus fotos en `public/fotos/`.
- Paquetes (`web.paquete` en el JSON):
  - `basico`: una sola página (index) con secciones y navegación por anclas (`#servicios`, `#galeria`…).
  - `negocio`: además páginas propias `servicios`, `galeria`, `contacto`; la navegación enlaza a páginas.

## Stack (decidido, no cambiar)
- Astro 5, salida estática. CSS propio con variables CSS (sin Tailwind). Mínimas dependencias (solo `astro`). Sin JS salvo lo imprescindible.
- Requiere Node >= 18.20.8 (recomendado 22). En esta máquina el Node del sistema es antiguo: usar `/opt/homebrew/opt/node@22/bin` en el PATH.
- Despliegue: Cloudflare Pages (gratis). Build `npm run build`, salida `dist`.
- Formulario: Web3Forms (POST HTML a `https://api.web3forms.com/submit`, `access_key` oculto, casilla de privacidad obligatoria, honeypot `botcheck`, redirección a `/gracias`).
- Estadísticas: Cloudflare Web Analytics, solo si `analytics.cloudflareToken` no está vacío.
- Prohibido: WordPress, Vercel, Netlify, Tailwind, integraciones de Astro innecesarias.

## Convenciones
- TODO el contenido del cliente vive en `src/data/negocio.json`. Nunca escribir textos del cliente en los componentes.
- Acceso a datos: importar `src/lib/negocio.ts` (tipos + helpers: `enlace()`, `telHref`, `waHref`, `mapaEmbed`…).
- `astro.config.mjs` lee el JSON con `fs` (no `import`) para fijar `site` desde `web.url`.
- Secciones opcionales (carta, galería, reservas, redes, destacados…): si están vacías no se pintan.
- `sitemap.xml` y `robots.txt` son endpoints propios en `src/pages/` (sin `@astrojs/sitemap`).
- Páginas legales (`aviso-legal`, `privacidad`) se generan desde `legal`; son plantillas genéricas que hay que revisar por cliente.
- JSON-LD LocalBusiness se genera en el layout desde el JSON (`negocio.tipoSchema`, `horarioSchema`).
- Mobile-first, accesible (lang="es", foco visible, alt en imágenes, contraste), imágenes `loading="lazy"` salvo la portada.
- Textos y README en español. Nunca usar datos de comercios reales en el ejemplo.
