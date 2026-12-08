// Proyecto de la DEMO: es un cliente más de la plantilla (la integración se importa en local).
// En un cliente real: import plantilla from 'business-web-template';
import { defineConfig } from 'astro/config';
import plantilla from './integracion.mjs';

export default defineConfig({
  integrations: [plantilla()],
});
