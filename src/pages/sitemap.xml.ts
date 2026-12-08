import type { APIRoute } from 'astro';
import { contexto, idiomas, ruta } from '../lib/negocio';

export const GET: APIRoute = ({ site }) => {
  const { esNegocio, tieneServicios, tieneCarta, tieneGaleria } = contexto();
  const paginas = [
    '/',
    ...(esNegocio && (tieneServicios || tieneCarta) ? ['/servicios'] : []),
    ...(esNegocio && tieneGaleria ? ['/galeria'] : []),
    ...(esNegocio ? ['/contacto'] : []),
  ];
  const hoy = new Date().toISOString().slice(0, 10);
  const multi = idiomas.length > 1;
  const urls = paginas.flatMap((p) =>
    idiomas.map((lang) => {
      const alternas = multi
        ? idiomas.map((i) => `\n    <xhtml:link rel="alternate" hreflang="${i}" href="${new URL(ruta(p, i), site).href}"/>`).join('')
        : '';
      return `  <url>\n    <loc>${new URL(ruta(p, lang), site).href}</loc>\n    <lastmod>${hoy}</lastmod>${alternas}\n  </url>`;
    })
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
