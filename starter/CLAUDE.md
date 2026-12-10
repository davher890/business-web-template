# Web de un comercio (cliente de business-web-template)

- Este repo SOLO tiene datos: `src/data/negocio*.json` y `public/fotos/`. No añadas componentes ni páginas aquí.
- El código (páginas, componentes, estilos, i18n) está en el paquete `business-web-template` (repo `davher890/business-web-template`, carpeta hermana `../web-pages`). Cualquier mejora de diseño o funcionalidad se hace allí, se publica con una nueva versión (tag `vX.Y.Z`) y se trae aquí con `npm update business-web-template`.
- Al elegir o cambiar el aspecto de este comercio (`estilo`: colores, `fuentes`, `patron`; fotos), sigue la guía estética `node_modules/business-web-template/docs/estetica.md`: una identidad propia para este negocio, fuentes alojadas en `public/fuentes/` (nunca Google Fonts) y contraste mínimo 4.5:1.
- La estructura de `negocio.json`, los idiomas y el modo muestra (`web.muestra`) están documentados en el README de la plantilla.
- Despliegue: Cloudflare Pages, build `npm run build`, salida `dist`, `NODE_VERSION=22`.
- Node 22 en esta máquina: `/opt/homebrew/opt/node@22/bin`.
