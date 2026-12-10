// Per-site design. Each client repo can bring its own design on top of the template:
//
//   src/styles/web.css           the site's own stylesheet, loaded after the base one
//   src/components/<Name>.astro  replaces a template section (Hero, Cabecera, Servicios…)
//   src/vistas/<Page>.astro      replaces a whole page layout (Inicio, Servicios, Galeria, Contacto, Gracias)
//
// Paths mirror plantilla/: to customise a section, copy
// node_modules/business-web-template/plantilla/components/Hero.astro to src/components/Hero.astro and edit it.
//
// How: the template imports overridable files as "@tema/<path>"; this Vite plugin resolves them to the
// client's src/<path> when it exists, otherwise to plantilla/<path>. "@plantilla/<path>" always points at
// the template, so a copied component keeps working (imports like @plantilla/lib/negocio).
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TEMPLATE_DIR = fileURLToPath(new URL('./', import.meta.url));

/** Overridable folders (relative to plantilla/ and to the client's src/). */
const OVERRIDABLE = ['components', 'vistas', 'styles'];

/** Lists the client's overrides, for the build log. */
export function listOverrides(clientSrc) {
  return OVERRIDABLE.flatMap((dir) =>
    existsSync(`${clientSrc}${dir}`)
      ? readdirSync(`${clientSrc}${dir}`).filter((f) => /\.(astro|css)$/.test(f)).map((f) => `${dir}/${f}`)
      : [],
  );
}

/** @param {string} clientSrc  absolute path of the client's src/ folder, ending in "/" */
export function themePlugin(clientSrc) {
  return {
    name: 'business-web-template:theme',
    enforce: 'pre',
    resolveId(id) {
      if (!id.startsWith('@tema/')) return null;
      const path = id.slice('@tema/'.length);
      const fromClient = `${clientSrc}${path}`;
      return existsSync(fromClient) ? fromClient : `${TEMPLATE_DIR}${path}`;
    },
  };
}
