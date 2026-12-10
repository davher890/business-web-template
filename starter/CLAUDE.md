# Web de un comercio (cliente de business-web-template)

- Este repo tiene los datos (`src/data/negocio*.json`, `public/fotos/`) y el DISEÑO PROPIO de esta web: `src/styles/web.css` y, si hace falta, secciones sustituidas en `src/components/<X>.astro` o páginas en `src/vistas/<X>.astro` (copiadas de `node_modules/business-web-template/plantilla/` y editadas). La funcionalidad (datos, idiomas, SEO, formulario, panel) no se toca aquí: va en la plantilla.
- El código (páginas, componentes, estilos, i18n) está en el paquete `business-web-template` (repo `davher890/business-web-template`, carpeta hermana `../web-pages`). Cualquier mejora de funcionalidad, o del diseño por defecto para todas las webs, se hace allí, se publica con una nueva versión (tag `vX.Y.Z`) y se trae aquí con `npm update business-web-template`.
- Al elegir o cambiar el aspecto de este comercio (`estilo`: colores, `fuentes`, `patron`; fotos), sigue la guía estética `node_modules/business-web-template/docs/estetica.md`: una identidad propia para este negocio, fuentes alojadas en `public/fuentes/` (nunca Google Fonts) y contraste mínimo 4.5:1.
- La estructura de `negocio.json`, los idiomas y el modo muestra (`web.muestra`) están documentados en el README de la plantilla.
- Despliegue: Cloudflare Pages, build `npm run build`, salida `dist`, `NODE_VERSION=22`.
- Node 22 en esta máquina: `/opt/homebrew/opt/node@22/bin`.
