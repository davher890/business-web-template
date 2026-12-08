import type { APIRoute } from 'astro';
import { contexto } from '../lib/negocio';
const { esMuestra } = contexto();

export const GET: APIRoute = ({ site }) =>
  new Response(esMuestra ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
