// Acceso tipado al contenido del cliente. Todo sale de src/data/negocio.json DEL PROYECTO DEL CLIENTE
// (alias @negocio, lo define integracion.mjs) y, para cada idioma extra, de src/data/negocio.<idioma>.json.
import base from '@negocio/negocio.json';
import { textos, type Textos } from '../i18n/textos';

export interface Servicio { nombre: string; descripcion?: string; precio?: string }
export interface Plato { nombre: string; descripcion?: string; precio?: string }
export interface SeccionCarta { seccion: string; platos: Plato[] }
export interface Foto { src: string; alt: string }

export interface Negocio {
  web: { url: string; paquete: 'basico' | 'negocio'; idiomas?: string[]; idioma?: string; muestra?: boolean };
  /** Panel de administración (/admin) con Supabase. Ver supabase/esquema.sql y el README. */
  admin?: { supabaseUrl: string; /** Clave publishable (o anon): es pública. */ supabaseKey: string; web: string };
  negocio: {
    nombre: string; eslogan: string; descripcion: string; tipoSchema: string;
    logo?: string; fotoPortada?: string;
  };
  contacto: {
    telefono?: string; whatsapp?: string; mensajeWhatsapp?: string; email?: string;
    direccion: string; codigoPostal: string; ciudad: string; barrio?: string;
    googleMaps?: string; resenasGoogle?: string; reservas?: string;
    instagram?: string; facebook?: string;
  };
  horario: { dias: string; horas: string }[];
  horarioSchema: string[];
  servicios: Servicio[];
  carta?: SeccionCarta[];
  galeria?: Foto[];
  destacados?: string[];
  preguntas?: { pregunta: string; respuesta: string }[];
  estilo: {
    primario: string; primarioTexto: string; acento: string; fondo: string;
    fondoAlt: string; texto: string; fuenteTitulos: string; fuenteTexto: string;
    /** Fuentes alojadas en la propia web (public/fuentes/*.woff2). Nunca enlazar a Google Fonts. */
    fuentes?: { familia: string; archivo: string; peso?: string; estilo?: 'normal' | 'italic' }[];
    /** Textura de fondo para la portada y las secciones alternas. */
    patron?: 'ninguno' | 'puntos' | 'lineas' | 'cuadricula' | 'grano';
  };
  formulario: { web3formsKey: string; asunto: string };
  analytics: { cloudflareToken: string };
  legal: { titular: string; nif: string; domicilio: string; email: string; registroMercantil?: string };
}

const datosBase = base as unknown as Negocio;

// ---------- Idiomas ----------
/** El primero es el principal (sin prefijo en la URL); el resto van en /<idioma>/… */
export const idiomas: string[] = datosBase.web.idiomas?.length ? datosBase.web.idiomas : [datosBase.web.idioma || 'es'];
export const idiomaPrincipal = idiomas[0];
export const idiomasExtra = idiomas.slice(1);
export const multiidioma = idiomas.length > 1;

const traducciones = import.meta.glob<{ default: unknown }>('@negocio/negocio.*.json', { eager: true });
/** Fichero de traducción de un idioma (busca por el final de la ruta; las claves dependen de cómo resuelva Vite el alias). */
const traduccionDe = (lang: string) =>
  Object.entries(traducciones).find(([ruta]) => ruta.endsWith(`/negocio.${lang}.json`))?.[1];

/** Mezcla la traducción sobre el original: objetos por clave y listas posición a posición. */
function mezclar<T>(original: T, traduccion: unknown): T {
  if (traduccion === undefined || traduccion === null) return original;
  if (Array.isArray(original)) {
    if (!Array.isArray(traduccion)) return original;
    return original.map((v, i) => mezclar(v, traduccion[i])) as T;
  }
  if (typeof original === 'object' && original !== null) {
    if (typeof traduccion !== 'object') return original;
    const res: Record<string, unknown> = { ...(original as Record<string, unknown>) };
    for (const [k, v] of Object.entries(traduccion as Record<string, unknown>)) {
      res[k] = k in res ? mezclar(res[k], v) : v;
    }
    return res as T;
  }
  return (typeof traduccion === typeof original ? traduccion : original) as T;
}

/** Idioma de la página según su URL: /en/... → "en"; el resto → idioma principal. */
export function idiomaDeUrl(url: URL): string {
  const primero = url.pathname.split('/')[1]?.replace(/\.html$/, '');
  return idiomasExtra.includes(primero) ? primero : idiomaPrincipal;
}

/** Quita el prefijo de idioma: /en/servicios → /servicios. */
export function rutaSinIdioma(url: URL): string {
  const limpia = url.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const lang = idiomaDeUrl(url);
  if (lang === idiomaPrincipal) return limpia;
  return limpia.slice(lang.length + 1) || '/';
}

/** Ruta de una página en un idioma: ruta('/servicios', 'en') → /en/servicios. Acepta anclas (/#horario). */
export function ruta(path: string, lang: string): string {
  if (lang === idiomaPrincipal) return path;
  if (path === '/') return `/${lang}`;
  if (path.startsWith('/#')) return `/${lang}${path.slice(1)}`;
  return `/${lang}${path}`;
}

// ---------- Contexto por idioma ----------
function crearContexto(lang: string) {
  const fichero = traduccionDe(lang);
  if (lang !== idiomaPrincipal && !fichero) {
    console.warn(`[i18n] Falta src/data/negocio.${lang}.json: se usarán los textos de ${idiomaPrincipal}.`);
  }
  const n = lang === idiomaPrincipal ? datosBase : mezclar(datosBase, fichero?.default);
  const c = n.contacto;
  const t: Textos = textos[lang] ?? textos.es;

  const esNegocio = n.web.paquete === 'negocio';
  const tieneCarta = (n.carta ?? []).some((s) => s.platos?.length);
  const tieneGaleria = (n.galeria ?? []).length > 0;
  const tieneServicios = n.servicios.length > 0;
  const direccionCompleta = [c.direccion, `${c.codigoPostal} ${c.ciudad}`].filter(Boolean).join(', ');

  /** Enlace de navegación: ancla en "basico", página propia en "negocio". */
  const enlace = (seccion: 'servicios' | 'galeria' | 'contacto' | 'horario' | 'ubicacion') =>
    ruta(esNegocio && ['servicios', 'galeria', 'contacto'].includes(seccion) ? `/${seccion}` : `/#${seccion}`, lang);

  return {
    lang, n, c, t,
    ruta: (path: string) => ruta(path, lang),
    esNegocio,
    /** Web de muestra para enseñar a un posible cliente: aviso visible + noindex en todo. */
    esMuestra: n.web.muestra === true,
    tieneCarta, tieneGaleria, tieneServicios,
    tieneRedes: Boolean(c.instagram || c.facebook),
    direccionCompleta,
    telHref: c.telefono ? `tel:${c.telefono.replace(/[^\d+]/g, '')}` : '',
    waHref: c.whatsapp
      ? `https://wa.me/${c.whatsapp.replace(/\D/g, '')}${c.mensajeWhatsapp ? `?text=${encodeURIComponent(c.mensajeWhatsapp)}` : ''}`
      : '',
    mapaEmbed: `https://www.google.com/maps?q=${encodeURIComponent(`${n.negocio.nombre}, ${direccionCompleta}`)}&output=embed&hl=${lang}`,
    mapaEnlace: c.googleMaps || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccionCompleta)}`,
    enlace,
    navegacion: [
      { texto: t.inicio, href: ruta('/', lang) },
      ...(tieneServicios || tieneCarta ? [{ texto: tieneCarta && !tieneServicios ? t.carta : t.servicios, href: enlace('servicios') }] : []),
      ...(tieneGaleria ? [{ texto: t.galeria, href: enlace('galeria') }] : []),
      { texto: t.horario, href: enlace('horario') },
      { texto: t.contacto, href: enlace('contacto') },
    ],
  };
}

export type Contexto = ReturnType<typeof crearContexto>;
const cache = new Map<string, Contexto>();

/** Contexto de un idioma concreto. */
export function contexto(lang: string = idiomaPrincipal): Contexto {
  if (!cache.has(lang)) cache.set(lang, crearContexto(lang));
  return cache.get(lang)!;
}

/** Contexto de la página actual (uso en componentes: `const x = ctx(Astro)`). */
export function ctx(astro: { url: URL }): Contexto {
  return contexto(idiomaDeUrl(astro.url));
}
