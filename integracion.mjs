// Integración de Astro "business-web-template".
// El proyecto del cliente solo aporta src/data/negocio*.json y public/fotos/; todo lo demás
// (páginas, componentes, estilos, sitemap, robots) lo inyecta esta integración.
import { readFileSync, existsSync } from 'node:fs';
import { resolveDataDir } from './plantilla/admin/build.mjs';
import { themePlugin, listOverrides, TEMPLATE_DIR } from './plantilla/theme.mjs';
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

        const clientSrc = fileURLToPath(new URL('src/', config.root));
        const overrides = listOverrides(clientSrc);
        if (overrides.length) logger.info(`Diseño propio: ${overrides.join(', ')}`);

        // Admin panel: texts published in Supabase take precedence over the repo's.
        const finalDataDir = await resolveDataDir({ dataDir: carpetaDatos, cacheDir: config.cacheDir, business: negocio, command, logger });

        updateConfig({
          site: config.site ?? negocio.web?.url,
          output: 'static',
          trailingSlash: 'never',
          build: { format: 'file' },
          vite: {
            resolve: {
              alias: {
                '@negocio': finalDataDir.replace(/\/$/, ''),
                '@plantilla': TEMPLATE_DIR.replace(/\/$/, ''),
              },
            },
            // Per-site design: @tema/… resolves to the client's src/… if it exists (see plantilla/theme.mjs).
            plugins: [themePlugin(clientSrc)],
            // Los .astro de la plantilla viven en node_modules: que Vite los compile.
            ssr: { noExternal: ['business-web-template'] },
          },
        });

        for (const [pattern, fichero] of RUTAS) {
          injectRoute({ pattern, entrypoint: aqui(`./plantilla/rutas/${fichero}`) });
        }
        if (negocio.admin?.supabaseUrl) injectRoute({ pattern: '/admin', entrypoint: aqui('./plantilla/rutas/admin.astro') });
        logger.info(`Web de "${negocio.negocio?.nombre}" (${(negocio.web?.idiomas ?? ['es']).join(', ')})`);
      },
    },
  };
}
