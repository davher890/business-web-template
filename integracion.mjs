// Integración de Astro "business-web-template".
// El proyecto del cliente solo aporta src/data/negocio*.json y public/fotos/; todo lo demás
// (páginas, componentes, estilos, sitemap, robots) lo inyecta esta integración.
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { aplicarTextos } from './plantilla/admin/campos.mjs';
import { crearSupabase } from './plantilla/admin/supabase.mjs';
import { fileURLToPath } from 'node:url';

const aqui = (ruta) => fileURLToPath(new URL(ruta, import.meta.url));

/** Páginas de la plantilla: [patrón de URL, fichero en plantilla/rutas]. */
const RUTAS = [
  ['/', 'index.astro'],
  ['/servicios', 'servicios.astro'],
  ['/galeria', 'galeria.astro'],
  ['/contacto', 'contacto.astro'],
  ['/gracias', 'gracias.astro'],
  ['/aviso-legal', 'aviso-legal.astro'],
  ['/privacidad', 'privacidad.astro'],
  ['/404', '404.astro'],
  ['/sitemap.xml', 'sitemap.xml.ts'],
  ['/robots.txt', 'robots.txt.ts'],
  ['/[idioma]', '[idioma]/index.astro'],
  ['/[idioma]/servicios', '[idioma]/servicios.astro'],
  ['/[idioma]/galeria', '[idioma]/galeria.astro'],
  ['/[idioma]/contacto', '[idioma]/contacto.astro'],
  ['/[idioma]/gracias', '[idioma]/gracias.astro'],
];

/**
 * Combina los textos publicados con los JSON del repo y los escribe en `destino`.
 * El idioma principal sustituye campos de negocio.json; los demás, de negocio.<idioma>.json.
 */
function generarDatos(carpetaDatos, destino, negocio, publicado) {
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  const idiomas = negocio.web?.idiomas?.length ? negocio.web.idiomas : [negocio.web?.idioma || 'es'];
  const ficheros = readdirSync(carpetaDatos).filter((f) => /^negocio(\.[a-z-]+)?\.json$/.test(f));
  for (const lang of idiomas.slice(1)) if (!ficheros.includes(`negocio.${lang}.json`)) ficheros.push(`negocio.${lang}.json`);
  for (const fichero of ficheros) {
    const lang = fichero.match(/^negocio\.([a-z-]+)\.json$/)?.[1];
    const ruta = `${carpetaDatos}${fichero}`;
    const base = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf-8')) : {};
    const textos = publicado?.[lang ?? idiomas[0]];
    const datos = textos ? aplicarTextos(base, textos, Boolean(lang)) : base;
    writeFileSync(`${destino}${fichero}`, JSON.stringify(datos, null, 2));
  }
}

/**
 * @param {{ datos?: string }} [opciones] datos: carpeta con negocio.json, relativa a la raíz del proyecto (por defecto "src/data").
 * @returns {import('astro').AstroIntegration}
 */
export default function plantilla(opciones = {}) {
  return {
    name: 'business-web-template',
    hooks: {
      'astro:config:setup': async ({ config, command, updateConfig, injectRoute, logger }) => {
        const carpetaDatos = fileURLToPath(new URL(`${opciones.datos ?? 'src/data'}/`, config.root));
        const ficheroNegocio = `${carpetaDatos}negocio.json`;
        if (!existsSync(ficheroNegocio)) {
          throw new Error(`[business-web-template] No encuentro ${ficheroNegocio}. Copia el ejemplo del README.`);
        }
        const negocio = JSON.parse(readFileSync(ficheroNegocio, 'utf-8'));

        // Panel de administración: los textos publicados en Supabase mandan sobre los del repo.
        let carpetaFinal = carpetaDatos;
        const admin = negocio.admin;
        if (admin?.supabaseUrl && admin?.supabaseKey && admin?.web && process.env.NEGOCIO_LOCAL !== '1') {
          try {
            const supabase = crearSupabase({ url: admin.supabaseUrl, clave: admin.supabaseKey });
            const publicado = await supabase.datosPublicados(admin.web);
            if (publicado) {
              carpetaFinal = fileURLToPath(new URL('negocio-panel/', config.cacheDir));
              generarDatos(carpetaDatos, carpetaFinal, negocio, publicado);
              logger.info('Textos del panel de administración aplicados.');
            } else {
              logger.info('Panel activo, sin textos publicados todavía: se usan los del repo.');
            }
          } catch (error) {
            // Al compilar para producción, mejor fallar (Cloudflare mantiene la versión anterior)
            // que publicar la web con textos viejos del repo.
            if (command === 'build') throw new Error(`[business-web-template] No se pudieron leer los textos del panel: ${error.message}`);
            logger.warn(`No se pudieron leer los textos del panel (${error.message}); se usan los del repo.`);
          }
        }

        updateConfig({
          site: config.site ?? negocio.web?.url,
          output: 'static',
          trailingSlash: 'never',
          build: { format: 'file' },
          vite: {
            resolve: { alias: { '@negocio': carpetaFinal.replace(/\/$/, '') } },
            // Los .astro de la plantilla viven en node_modules: que Vite los compile.
            ssr: { noExternal: ['business-web-template'] },
          },
        });

        for (const [pattern, fichero] of RUTAS) {
          injectRoute({ pattern, entrypoint: aqui(`./plantilla/rutas/${fichero}`) });
        }
        if (admin?.supabaseUrl) injectRoute({ pattern: '/admin', entrypoint: aqui('./plantilla/rutas/admin.astro') });
        logger.info(`Web de "${negocio.negocio?.nombre}" (${(negocio.web?.idiomas ?? ['es']).join(', ')})`);
      },
    },
  };
}
