// Acceso tipado al contenido del cliente. Todo sale de src/data/negocio.json.
import datos from '../data/negocio.json';

export interface Servicio { nombre: string; descripcion?: string; precio?: string }
export interface Plato { nombre: string; descripcion?: string; precio?: string }
export interface SeccionCarta { seccion: string; platos: Plato[] }
export interface Foto { src: string; alt: string }

export interface Negocio {
  web: { url: string; paquete: 'basico' | 'negocio'; idioma: string; muestra?: boolean };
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
  };
  formulario: { web3formsKey: string; asunto: string };
  analytics: { cloudflareToken: string };
  legal: { titular: string; nif: string; domicilio: string; email: string; registroMercantil?: string };
}

export const n = datos as Negocio;
export const c = n.contacto;

export const esNegocio = n.web.paquete === 'negocio';
/** Web de muestra para enseñar a un posible cliente: aviso visible + noindex en todo. */
export const esMuestra = n.web.muestra === true;

export const tieneCarta = (n.carta ?? []).some((s) => s.platos?.length);
export const tieneGaleria = (n.galeria ?? []).length > 0;
export const tieneServicios = n.servicios.length > 0;
export const tieneRedes = Boolean(c.instagram || c.facebook);

export const direccionCompleta = [c.direccion, `${c.codigoPostal} ${c.ciudad}`].filter(Boolean).join(', ');

export const telHref = c.telefono ? `tel:${c.telefono.replace(/[^\d+]/g, '')}` : '';
export const waHref = c.whatsapp
  ? `https://wa.me/${c.whatsapp.replace(/\D/g, '')}${c.mensajeWhatsapp ? `?text=${encodeURIComponent(c.mensajeWhatsapp)}` : ''}`
  : '';
export const mapaEmbed = `https://www.google.com/maps?q=${encodeURIComponent(`${n.negocio.nombre}, ${direccionCompleta}`)}&output=embed`;
export const mapaEnlace = c.googleMaps || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccionCompleta)}`;

/** Enlace de navegación: ancla en "basico", página propia en "negocio". */
export function enlace(seccion: 'servicios' | 'galeria' | 'contacto' | 'horario' | 'ubicacion'): string {
  const conPagina = ['servicios', 'galeria', 'contacto'];
  return esNegocio && conPagina.includes(seccion) ? `/${seccion}` : `/#${seccion}`;
}

export const navegacion = [
  { texto: 'Inicio', href: '/' },
  ...(tieneServicios || tieneCarta ? [{ texto: tieneCarta && !tieneServicios ? 'Carta' : 'Servicios', href: enlace('servicios') }] : []),
  ...(tieneGaleria ? [{ texto: 'Galería', href: enlace('galeria') }] : []),
  { texto: 'Horario', href: enlace('horario') },
  { texto: 'Contacto', href: enlace('contacto') },
];
