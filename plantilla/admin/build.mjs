// Build step of the admin panel: fetches the texts published in Supabase and merges them over the
// client's JSON files. Called from integracion.mjs (astro:config:setup).
import { readFileSync, existsSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyTexts } from './fields.mjs';
import { createSupabase } from './supabase.mjs';

/**
 * Writes the client's data files into `outDir`, with the published texts applied: the main language
 * replaces fields of negocio.json, every other language those of negocio.<lang>.json.
 */
function writeMergedData(dataDir, outDir, business, published) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const languages = business.web?.idiomas?.length ? business.web.idiomas : [business.web?.idioma || 'es'];
  const files = readdirSync(dataDir).filter((f) => /^negocio(\.[a-z-]+)?\.json$/.test(f));
  for (const lang of languages.slice(1)) if (!files.includes(`negocio.${lang}.json`)) files.push(`negocio.${lang}.json`);
  for (const file of files) {
    const lang = file.match(/^negocio\.([a-z-]+)\.json$/)?.[1];
    const path = `${dataDir}${file}`;
    const base = existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')) : {};
    const texts = published?.[lang ?? languages[0]];
    writeFileSync(`${outDir}${file}`, JSON.stringify(texts ? applyTexts(base, texts, Boolean(lang)) : base, null, 2));
  }
}

/**
 * Returns the data directory the site should be built from: `dataDir` itself, or a generated copy
 * with the panel's published texts applied.
 * @param {{ dataDir: string, cacheDir: URL, business: any, command: string, logger: any }} options
 */
export async function resolveDataDir({ dataDir, cacheDir, business, command, logger }) {
  const admin = business.admin;
  if (!admin?.supabaseUrl || !admin?.supabaseKey || !admin?.site || process.env.NEGOCIO_LOCAL === '1') return dataDir;
  try {
    const published = await createSupabase({ url: admin.supabaseUrl, key: admin.supabaseKey }).publishedContent(admin.site);
    if (!published) {
      logger.info('Panel activo, sin textos publicados todavía: se usan los del repo.');
      return dataDir;
    }
    const outDir = fileURLToPath(new URL('negocio-panel/', cacheDir));
    writeMergedData(dataDir, outDir, business, published);
    logger.info('Textos del panel de administración aplicados.');
    return outDir;
  } catch (error) {
    // In a production build it is better to fail (Cloudflare keeps the previous version)
    // than to publish the site with stale texts from the repo.
    if (command === 'build') throw new Error(`[business-web-template] No se pudieron leer los textos del panel: ${error.message}`);
    logger.warn(`No se pudieron leer los textos del panel (${error.message}); se usan los del repo.`);
    return dataDir;
  }
}
