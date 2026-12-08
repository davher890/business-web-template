// Todo el código de la web vive en el paquete business-web-template.
// Este repo solo tiene los datos del comercio (src/data/) y sus fotos (public/fotos/).
import { defineConfig } from 'astro/config';
import plantilla from 'business-web-template';

export default defineConfig({
  integrations: [plantilla()],
});
