// @ts-check
import { defineConfig } from 'astro/config';
import { readFileSync } from 'node:fs';

// Se lee con fs (no con import) para no meter el JSON en el grafo de config.
const negocio = JSON.parse(
  readFileSync(new URL('./src/data/negocio.json', import.meta.url), 'utf-8')
);

export default defineConfig({
  site: negocio.web.url,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
});
