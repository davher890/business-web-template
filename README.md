# Plantilla de webs para pequeños comercios

Plantilla única en **Astro 5** (salida estática) para webs de peluquerías, barberías, bares, restaurantes, carnicerías… Se distribuye como **paquete** (integración de Astro): **cada cliente tiene su propio repo con solo sus datos** (`src/data/negocio.json`) y sus fotos (`public/fotos/`). El código vive únicamente aquí; una mejora se publica una vez y llega a todos los clientes con `npm update`.

- Despliegue: Cloudflare Pages (plan gratuito).
- Formulario: Web3Forms.
- Estadísticas: Cloudflare Web Analytics (opcional, sin cookies).

---

## 1. Arquitectura y cómo arrancar

```
business-web-template/  (este repo, público)          <cliente>-web/  (un repo privado por cliente)
├── integracion.mjs   ← la integración de Astro        ├── package.json      ← depende de business-web-template#semver:^1.0.0
├── plantilla/        ← TODO el código                 ├── astro.config.mjs  ← integrations: [plantilla()]
│   ├── rutas/          páginas, sitemap, robots, 404  ├── src/data/negocio.json      ← contenido
│   ├── vistas/         contenido de cada página       ├── src/data/negocio.en.json   ← traducción (opcional)
│   ├── components/     secciones                      └── public/fotos/              ← fotos
│   ├── layouts/        SEO, JSON-LD, cabecera, pie
│   ├── lib/negocio.ts  lectura del JSON + idiomas
│   ├── i18n/textos.ts  textos fijos por idioma
│   └── styles/
├── src/data/, public/fotos/ ← datos de la DEMO (este repo es también un cliente: la demo)
├── starter/          ← ficheros base de un repo de cliente
└── scripts/          ← nuevo-cliente.sh, actualizar-clientes.sh
```

La integración inyecta todas las páginas en el proyecto del cliente, apunta el alias `@negocio` a su `src/data/` y fija `site` desde `web.url`. El cliente no tiene `src/pages`; su diseño propio (CSS y, si quiere, secciones) va en `src/styles/` y `src/components/` (ver *Diseño propio de cada web*).

**Requisitos:** Node.js 18.20.8 o superior (recomendado 22; hay `.nvmrc`), Git, GitHub CLI (`gh`) con sesión iniciada.

```bash
npm install
npm run dev        # demo en http://localhost:4321 (con recarga al editar plantilla/)
npm run build      # genera la demo en dist/
```

Para probar la plantilla sin publicar en un cliente concreto: aquí `npm pack --pack-destination /tmp` y en el repo del cliente `npm install /tmp/business-web-template-X.Y.Z.tgz` (luego `git checkout package.json package-lock.json && npm install` para volver). Evita `npm link`: con enlaces simbólicos Astro no compila los estilos de las páginas inyectadas.

### Publicar una versión de la plantilla

1. Haz el cambio en `plantilla/` y pruébalo con la demo (`npm run dev` / `npm run build`).
2. Sube la versión en `package.json` siguiendo semver:
   - **parche** `1.0.1`: arreglos; **menor** `1.1.0`: novedades compatibles (campos nuevos opcionales);
   - **mayor** `2.0.0`: cambios que obligan a tocar el `negocio.json` de los clientes. Los clientes en `^1` **no** la reciben solos.
3. `git commit -am "v1.1.0: …" && git tag v1.1.0 && git push && git push --tags`
4. `scripts/actualizar-clientes.sh` → en cada repo con el topic `business-web-cliente` hace `npm update`, **comprueba que compila** y sube el `package-lock.json`. Cloudflare redespliega cada web. Si un cliente no compila, no se sube y te avisa.
   - Solo algunos: `scripts/actualizar-clientes.sh barber-hamza-web finca-nogales-web`.

### Paquetes

| `web.paquete` | Qué incluye |
|---|---|
| `basico` | Una sola página con todas las secciones; el menú usa anclas (`/#servicios`…). Las URL `/servicios`, `/galeria` y `/contacto` redirigen a su ancla. |
| `negocio` | Lo anterior + páginas propias `/servicios` (servicios y carta), `/galeria` y `/contacto`; el menú enlaza a esas páginas. |

Las secciones opcionales (carta, galería, destacados, reservas, redes, reseñas) **no se muestran si están vacías** (`[]` o `""`).

---

## 2. Crear la web de un cliente nuevo

1. **Crea su repo:** `scripts/nuevo-cliente.sh peluqueria-lola-web "Peluquería Lola"`. Crea `../peluqueria-lola-web` con los ficheros de `starter/`, los datos y fotos de ejemplo (sin las claves de la demo y en modo muestra), instala, y lo sube a GitHub como repo privado con el topic `business-web-cliente`.
2. **Edita `src/data/negocio.json`** (en el repo del cliente):
   - `web.url`: dominio final con `https://` y sin barra final (se usa para canonical, sitemap y Open Graph).
   - `web.paquete`: `basico` o `negocio`.
   - `web.idiomas`: idiomas de la web, el primero es el principal. `["es"]` = solo español (sin selector). `["es", "en"]` = español + inglés en `/en/…` con selector en la cabecera (ver sección *Idiomas*).
   - `web.muestra`: `true` mientras sea una muestra para enseñar al cliente (aviso visible y oculta a Google). **Ponlo a `false` al entregar.**
   - `negocio.tipoSchema`: tipo de [schema.org](https://schema.org/LocalBusiness) — `HairSalon`, `BarberShop`, `BeautySalon`, `Restaurant`, `BarOrPub`, `CafeOrCoffeeShop`, `Butcher`… (si dudas, `LocalBusiness`).
   - `contacto.whatsapp`: solo dígitos con prefijo `34` (ej. `34600123456`).
   - `contacto.googleMaps` y `contacto.resenasGoogle`: enlaces de la ficha de Google Business (en la ficha: *Compartir* y *Pedir reseñas*).
   - `horario` (lo que se lee en la web) y `horarioSchema` (formato schema.org: `Mo`, `Tu`, `We`, `Th`, `Fr`, `Sa`, `Su`, p. ej. `"Tu-Fr 10:00-20:00"`).
   - `preguntas` (opcional): preguntas frecuentes `[{pregunta, respuesta}]`; se muestran desplegables sin JS.
   - `servicios` o `carta` (para restaurantes puedes dejar `servicios: []` y rellenar `carta`).
   - `estilo`: colores de la marca. Comprueba el contraste de `primarioTexto` sobre `primario` y de `texto` sobre `fondo` (mínimo 4.5:1, p. ej. con https://webaim.org/resources/contrastchecker/).
     Cada cliente debe tener **su propia identidad** (ver la guía [`docs/estetica.md`](docs/estetica.md)): paleta con un color dominante y un acento marcado, y tipografías con carácter.
   - `estilo.fuentes` (opcional): fuentes **alojadas en la propia web**, nunca enlazadas a Google Fonts (RGPD). Copia los `.woff2` (subconjunto *latin*) a `public/fuentes/` con su licencia OFL y decláralas: `[{ "familia": "Bodoni Moda", "archivo": "/fuentes/bodoni-moda.woff2", "peso": "400 900" }]` (`"estilo": "italic"` para la cursiva). Luego úsalas en `fuenteTitulos` / `fuenteTexto` con una alternativa: `"'Bodoni Moda', Georgia, serif"`. Las fuentes de Google se pueden bajar de [Fontsource](https://fontsource.org) (`npm pack @fontsource-variable/<fuente>` y coger `files/*-latin-*.woff2`). Máximo dos familias.
   - `estilo.patron` (opcional): textura de la portada y de las secciones alternas: `ninguno` (por defecto), `puntos`, `lineas`, `cuadricula` o `grano`.
   - `legal`: datos del titular para el aviso legal y la privacidad.
3. **Sustituye las fotos** de `public/fotos/` (puedes usar `.jpg`/`.webp` y actualizar las rutas en el JSON):
   - Portada: 1600×900 aprox., < 300 KB.
   - Galería: 800×600 (4:3), < 150 KB cada una. Escribe un `alt` descriptivo para cada foto.
   - Logo cuadrado (SVG o PNG 512×512).
   - Comprime con https://squoosh.app (WebP, calidad 75-80).
4. **Comprueba en local** (en el repo del cliente): `npm run dev`, revisa en móvil (herramientas de desarrollador) y después `npm run build && npm run preview`. Pasa Lighthouse en Chrome (pestaña *Lighthouse*).

---

### Idiomas

1. Añade el idioma en `web.idiomas` (p. ej. `["es", "en"]`). El primero no lleva prefijo (`/servicios`); los demás sí (`/en/servicios`).
2. Crea `src/data/negocio.<idioma>.json` (p. ej. `negocio.en.json`) **solo con los textos traducidos**. Se mezcla sobre `negocio.json`:
   - Objetos por clave: `{"negocio": {"eslogan": "…"}}` traduce solo el eslogan.
   - Listas **posición a posición, en el mismo orden**: en `servicios`, `horario`, `galeria`, `destacados`, `preguntas`… pon un elemento por cada uno del original con los campos a traducir (lo que no pongas, como `precio`, se queda igual). Ver `negocio.en.json` de ejemplo.
   - Si falta el fichero, el build avisa y se usan los textos del idioma principal.
3. Los textos fijos de la interfaz (botones, menús, formulario) están en `plantilla/i18n/textos.ts` (aquí, en la plantilla) en español e inglés. Para otro idioma (fr, de…), copia el bloque `es` y tradúcelo; si no, se verán en español.
4. Las páginas **legales** solo existen en el idioma principal (son textos de la ley española); desde otros idiomas se enlazan marcadas como *"(in Spanish)"*. La 404 también es única.
5. SEO: cada página lleva `hreflang` y `x-default`, `<html lang>` y `og:locale` correctos, y el sitemap incluye todas las versiones.

## 3. Desplegar en Cloudflare Pages desde GitHub

1. Sube el repo del cliente a GitHub (`git push`).
2. Entra en https://dash.cloudflare.com → **Workers & Pages** → **Create application**.
3. ⚠️ **No sigas el asistente que aparece: crea un Worker, no un proyecto de Pages.** Baja hasta el final y pulsa el enlace **"Looking to deploy Pages? Get started"** → **Import an existing Git repository** → **Get started**.
   - Cómo distinguirlos: un Worker publica en `*.<cuenta>.workers.dev` y en la lista sale con el icono `<>`; Pages publica en `*.pages.dev`. Si te equivocas, crea el de Pages y borra el Worker (**… → Delete**).
4. Autoriza GitHub (la primera vez) y elige el repositorio. En la app de GitHub de Cloudflare usa **Only select repositories** y añade cada repo de cliente según lo crees (GitHub → Settings → Applications → Cloudflare Workers and Pages → Configure).
5. Configuración de build:
   - Project name: el del repo (p. ej. `peluqueria-lola-web`). Es el subdominio de la URL.
   - Production branch: `main` (o la rama del cliente)
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variables: `NODE_VERSION` = `22` (si no, el build puede usar un Node antiguo y fallar)
6. **Save and Deploy.** En un minuto tendrás la web en `https://<proyecto>.pages.dev`.
   - Si el nombre ya está cogido en Cloudflare, añade un sufijo aleatorio (p. ej. `business-web-template-3nu.pages.dev`). Usa la URL que te muestre.
7. Cada `git push` a esa rama vuelve a desplegar automáticamente (historial en el proyecto → **Deployments**).
8. **Muestras para clientes:** mientras no haya dominio, pon en `web.url` la URL `*.pages.dev` real para que canonical, sitemap y Open Graph apunten bien. Cámbiala al dominio final al conectarlo.

Notas:
- Las URL salen sin `.html` (`/servicios`); Pages redirige `/servicios.html` → `/servicios` solo.
- `plantilla/rutas/404.astro` genera `404.html`. Es imprescindible: sin él, Pages sirve la portada con código 200 en cualquier URL inexistente (malo para SEO).

---

## 4. Conectar un dominio .es (DonDominio o Dinahosting) con DNS en Cloudflare

1. Compra el dominio en DonDominio o Dinahosting (a nombre del cliente si es posible).
2. En Cloudflare: **Add a domain** → escribe el dominio → plan **Free**. Cloudflare te dará **dos nameservers** (p. ej. `ana.ns.cloudflare.com`).
3. En el registrador cambia los DNS/nameservers por los de Cloudflare:
   - **DonDominio:** Dominios → el dominio → *Servidores DNS* → *Personalizados* → pega los dos de Cloudflare.
   - **Dinahosting:** Panel → Dominios → el dominio → *DNS* / *Servidores DNS* → *Usar otros servidores* → pega los dos de Cloudflare.
   - Los `.es` pueden tardar unas horas en propagar. Cloudflare te avisará por email cuando esté activo.
4. En Cloudflare Pages → tu proyecto → **Custom domains** → **Set up a custom domain** → añade `dominio.es` y también `www.dominio.es`. Cloudflare crea los registros DNS solo.
5. Redirige `www` al dominio principal (o al revés): **Rules → Redirect Rules** → plantilla *Redirect from WWW to root*.
6. Comprueba que `web.url` en `negocio.json` coincide con el dominio final.

---

## 5. Web3Forms y Cloudflare Web Analytics

### Web3Forms (formulario de contacto)
1. Ve a https://web3forms.com, escribe **el email del cliente** (donde quiere recibir los mensajes) y pulsa *Create Access Key*. La clave llega a ese correo.
2. Pégala en `formulario.web3formsKey` y ajusta `formulario.asunto`.
3. La clave es pública por diseño (va en el HTML); en el panel de Web3Forms puedes restringirla al dominio del cliente.
4. Sin clave, el formulario **no se publica** (en `npm run dev` verás un aviso).
5. Incluye honeypot antispam (`botcheck`), casilla obligatoria de privacidad y redirección a `/gracias`.

### Cloudflare Web Analytics (estadísticas sin cookies)
1. Cloudflare → **Analytics & Logs → Web Analytics** → **Add a site** → escribe el dominio.
2. Copia el `token` que aparece en el fragmento JS (`data-cf-beacon='{"token": "…"}'`).
3. Pégalo en `analytics.cloudflareToken`. Si está vacío, no se carga ningún script.
   (Alternativa: en Pages → proyecto → *Metrics* → activar Web Analytics, sin tocar el JSON.)

---

## 6. Diseño propio de cada web

La plantilla da la **funcionalidad** (datos, idiomas, SEO, legales, formulario, panel) y un **diseño por defecto**. El diseño de cada web vive **en su propio repo**, para que no se parezcan entre sí:

| En el repo del cliente | Qué hace |
|---|---|
| `src/styles/web.css` | Hoja de estilos de esa web. Se carga después de la base: tipografía, maquetación, fondos, animaciones… |
| `src/components/<Nombre>.astro` | Sustituye una sección de la plantilla (`Hero`, `Cabecera`, `Servicios`, `Pie`…). |
| `src/vistas/<Página>.astro` | Sustituye una página entera (`Inicio`, `Servicios`, `Galeria`, `Contacto`, `Gracias`), p. ej. para cambiar el orden de las secciones. |

Las rutas son las mismas que en `plantilla/`. Para rehacer la portada:

```bash
cp node_modules/business-web-template/plantilla/components/Hero.astro src/components/
```

y edítala. Los componentes copiados siguen funcionando porque importan con `@plantilla/…` (siempre la plantilla) y `@tema/…` (la versión del cliente si existe, si no la de la plantilla). Para leer los datos se usa `ctx(Astro)` de `@plantilla/lib/negocio`: es el **contrato** entre plantilla y webs, y cambiarlo de forma incompatible es una versión mayor.

- Todos los estilos de la plantilla están en la capa CSS `@layer plantilla`, así que **cualquier regla de `web.css` gana** sin importar la especificidad: basta con `.hero h1 { … }`.
- Un componente sustituido **ya no recibe las mejoras** de la plantilla en esa sección: sustituye solo lo que da personalidad (portada, cabecera…) y deja el resto.
- Al compilar, el log muestra `Diseño propio: …` con lo que el cliente sustituye. Si añades un fichero con `npm run dev` en marcha, reinícialo.
- `scripts/nuevo-cliente.sh` crea `src/styles/web.css` vacío con instrucciones. Sigue la guía [`docs/estetica.md`](docs/estetica.md).

## 7. Panel de administración para el cliente (opcional)

El cliente entra en `https://su-web/admin` con su email y contraseña y edita **los textos**: frase principal, descripción, destacados, contacto (teléfono, WhatsApp, email), horario, servicios, carta y preguntas frecuentes, en cada idioma. Las fotos, colores y datos legales siguen en el repo (de momento).

**Cómo funciona:** la web sigue siendo estática. Los textos viven en Supabase (un solo proyecto para todos los clientes):

1. El cliente edita y pulsa **Guardar borrador** (la web no cambia).
2. Pulsa **Publicar en la web**: el borrador pasa a "publicado" y Supabase llama al *deploy hook* de Cloudflare Pages.
3. Cloudflare recompila la web; al compilar, la integración lee los textos publicados y los aplica sobre el `negocio.json` del repo. En 1–2 minutos está en línea.

Si Supabase no responde al compilar, la compilación **falla a propósito** y Cloudflare mantiene la versión anterior (mejor eso que publicar textos viejos). Los campos editables están en `plantilla/admin/fields.mjs` y **todas las llamadas a Supabase en `plantilla/admin/supabase.mjs`** (los usan el panel, la compilación —`plantilla/admin/build.mjs`— y el alta). El código del panel está en inglés; lo que ve el cliente, en español.

### Puesta en marcha (una vez)

1. En tu proyecto de Supabase, **SQL Editor** → pega y ejecuta [`supabase/schema.sql`](supabase/schema.sql). Crea el esquema de Postgres **`web`** (separado de `public` y de lo que ya tengas) con las tablas `sites`, `admins` y `deploy_hooks`, protegidas con RLS: cada usuario solo ve y edita el borrador de sus webs.
2. **Project Settings → Data API → Exposed schemas**: añade `web` y guarda. Sin esto la API responde que el esquema no existe.
3. Ten a mano de *Project Settings → API Keys*: la **URL del proyecto**, la **publishable key** (`sb_publishable_…`, pública) y la **secret key** (`sb_secret_…`, secreta: solo en tu ordenador, nunca en un repo ni en un chat). Valen también las antiguas *anon* y *service_role*.
4. Recomendado: en *Authentication → Sign In / Providers* desactiva **Allow new users to sign up** (las cuentas las creas tú con el script).

### Activar el panel en un cliente

1. En Cloudflare Pages → el proyecto del cliente → *Settings → Builds → Deploy hooks* → **Add deploy hook** (rama `main`). Copia la URL.
2. Desde esta carpeta, con las claves en un fichero `.env` (git lo ignora) con `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`:
   ```bash
   node --env-file=.env scripts/admin-setup.mjs ../peluqueria-lola-web cliente@correo.es --hook https://api.cloudflare.com/…
   ```
   Añade el bloque `admin` al `negocio.json` del cliente, sube sus textos actuales a Supabase, guarda el deploy hook, crea el usuario con una **contraseña aleatoria** (la imprime) y le da acceso. Se puede repetir: no pisa textos ni contraseñas existentes. Para dar acceso a otra persona, repítelo con su email.
3. En el repo del cliente: `git commit -am "Activar panel" && git push`. Cloudflare publica `/admin`.
4. Entrégale al cliente la dirección `/admin`, su email y la contraseña (en persona); puede cambiarla en el panel.

```json
"admin": { "supabaseUrl": "https://xxxx.supabase.co", "supabaseKey": "sb_publishable_…", "site": "peluqueria-lola" }
```

- **Desde que el panel está activo, los textos buenos están en Supabase**, no en el `negocio.json` del repo (que queda como respaldo y para el resto de datos). Si cambias un texto en el repo, no se verá: cámbialo en el panel.
- Compilar en local sin conexión: `NEGOCIO_LOCAL=1 npm run dev` (usa los textos del repo).
- `/admin` lleva `noindex` y no aparece en el sitemap. Solo existe si el cliente tiene el bloque `admin`.
- Cada publicación es una compilación en Cloudflare (500 al mes gratis por cuenta); el panel permite como mucho una por minuto.

## 8. Checklist antes de entregar

- [ ] Si es multiidioma: `negocio.<idioma>.json` revisado por un nativo y con el mismo número/orden de servicios, horario, preguntas… que `negocio.json`.
- [ ] Textos revisados por el cliente (nombre, eslogan, descripción, servicios, precios, horario). Sin faltas.
- [ ] `web.url` con el dominio final; `paquete` correcto; **`muestra: false`**.
- [ ] Fotos reales del cliente, comprimidas, con `alt` descriptivo; sin marcadores de ejemplo.
- [ ] Teléfono y WhatsApp probados desde el móvil (botón flotante y portada).
- [ ] Enlace de reservas, Instagram/Facebook y reseñas de Google funcionan (o están vacíos).
- [ ] Mapa muestra la ubicación correcta.
- [ ] **Legal revisado:** datos del titular, NIF, domicilio; textos de aviso legal y privacidad adaptados (son plantillas genéricas).
- [ ] **Formulario probado** en producción: llega el email al cliente y redirige a `/gracias`.
- [ ] Web Analytics activo (si se ha contratado).
- [ ] Lighthouse ≥ 90 en Rendimiento, Accesibilidad, Buenas prácticas y SEO (en móvil).
- [ ] `https://dominio.es/sitemap.xml` y `/robots.txt` accesibles; dominio con HTTPS y redirección www.
- [ ] **Google Business Profile** del cliente enlazado a la web (campo *Sitio web*) y web enviada a Google Search Console con el sitemap.
