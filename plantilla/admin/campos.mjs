// Campos que el cliente puede editar desde /admin. Es la ÚNICA lista: la usan el panel (navegador),
// la integración al compilar y scripts/alta-panel.mjs. Todo lo que no esté aquí (web, estilo, fotos,
// formulario, analytics, legal, dirección…) sigue viniendo de src/data/negocio.json del repo del cliente.
//
// Tipos: texto (una línea), parrafo (varias líneas), lista (de textos o de objetos).
// traducible: false → solo se edita en el idioma principal (teléfono, email…).
// siempre: true → la sección se muestra aunque esté vacía (si no, solo si el comercio ya la usa).

const servicio = [
  { clave: 'nombre', etiqueta: 'Nombre', tipo: 'texto', max: 120 },
  { clave: 'descripcion', etiqueta: 'Descripción', tipo: 'parrafo', max: 500, opcional: true },
  { clave: 'precio', etiqueta: 'Precio', tipo: 'texto', max: 40, opcional: true, ayuda: 'Ej.: 25 €, desde 30 €, Consultar' },
];

export const GRUPOS = [
  {
    titulo: 'Portada',
    campos: [
      { ruta: 'negocio.eslogan', etiqueta: 'Frase principal', tipo: 'texto', max: 140 },
      { ruta: 'negocio.descripcion', etiqueta: 'Descripción', tipo: 'parrafo', max: 700, ayuda: 'También es la descripción que muestra Google.' },
      { ruta: 'destacados', etiqueta: 'Puntos destacados', tipo: 'lista', elemento: 'texto', max: 140, maxElementos: 8, siempre: true },
    ],
  },
  {
    titulo: 'Contacto',
    campos: [
      { ruta: 'contacto.telefono', etiqueta: 'Teléfono', tipo: 'texto', max: 30, traducible: false, opcional: true },
      { ruta: 'contacto.whatsapp', etiqueta: 'WhatsApp', tipo: 'texto', max: 15, traducible: false, opcional: true, patron: '^[0-9]*$', ayuda: 'Solo números, con 34 delante. Ej.: 34600123456' },
      { ruta: 'contacto.mensajeWhatsapp', etiqueta: 'Mensaje inicial de WhatsApp', tipo: 'texto', max: 200, opcional: true },
      { ruta: 'contacto.email', etiqueta: 'Email', tipo: 'texto', max: 120, traducible: false, opcional: true, patron: '^$|^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
    ],
  },
  {
    titulo: 'Horario',
    campos: [
      {
        ruta: 'horario', etiqueta: 'Horario', tipo: 'lista', maxElementos: 14, siempre: true,
        elemento: [
          { clave: 'dias', etiqueta: 'Días', tipo: 'texto', max: 60 },
          { clave: 'horas', etiqueta: 'Horas', tipo: 'texto', max: 80 },
        ],
      },
    ],
  },
  { titulo: 'Servicios', campos: [{ ruta: 'servicios', etiqueta: 'Servicio', tipo: 'lista', maxElementos: 60, elemento: servicio }] },
  {
    titulo: 'Carta',
    campos: [
      {
        ruta: 'carta', etiqueta: 'Sección de la carta', tipo: 'lista', maxElementos: 20,
        elemento: [
          { clave: 'seccion', etiqueta: 'Nombre de la sección', tipo: 'texto', max: 80 },
          { clave: 'platos', etiqueta: 'Plato', tipo: 'lista', maxElementos: 60, elemento: servicio },
        ],
      },
    ],
  },
  {
    titulo: 'Preguntas frecuentes',
    campos: [
      {
        ruta: 'preguntas', etiqueta: 'Pregunta', tipo: 'lista', maxElementos: 20, siempre: true,
        elemento: [
          { clave: 'pregunta', etiqueta: 'Pregunta', tipo: 'texto', max: 200 },
          { clave: 'respuesta', etiqueta: 'Respuesta', tipo: 'parrafo', max: 1500 },
        ],
      },
    ],
  },
];

export const CAMPOS = GRUPOS.flatMap((g) => g.campos);

export const leer = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function escribir(obj, ruta, valor) {
  const claves = ruta.split('.');
  let o = obj;
  for (const k of claves.slice(0, -1)) o = o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {});
  o[claves.at(-1)] = valor;
}

const maxPorDefecto = { texto: 200, parrafo: 1500 };

/** Normaliza un valor según su definición: recorta textos y descarta claves o tipos desconocidos. */
export function limpiar(def, valor, soloTraducibles = false) {
  if (def.tipo === 'lista') {
    if (!Array.isArray(valor)) return undefined;
    const lista = valor.slice(0, def.maxElementos ?? 100);
    if (def.elemento === 'texto') {
      return lista.map((v) => limpiar({ tipo: 'texto', max: def.max }, v) ?? '');
    }
    return lista.map((item) => {
      const salida = {};
      for (const sub of def.elemento) {
        if (soloTraducibles && sub.traducible === false) continue;
        const v = limpiar(sub, item?.[sub.clave], soloTraducibles);
        if (v !== undefined) salida[sub.clave] = v;
      }
      return salida;
    });
  }
  if (typeof valor !== 'string') return undefined;
  return valor.trim().slice(0, def.max ?? maxPorDefecto[def.tipo] ?? 200);
}

/** Saca de unos datos (negocio.json o negocio.<idioma>.json) solo los campos editables. */
export function extraerTextos(datos, soloTraducibles = false) {
  const textos = {};
  for (const def of CAMPOS) {
    if (soloTraducibles && def.traducible === false) continue;
    const v = limpiar(def, leer(datos, def.ruta), soloTraducibles);
    if (v !== undefined) escribir(textos, def.ruta, v);
  }
  return textos;
}

/**
 * En una traducción, un texto vacío significa "sin traducir": se quita (o se deja a null dentro
 * de una lista, para no descolocar posiciones) y la web muestra el texto del idioma principal.
 */
function sinVacios(v) {
  if (v === '') return undefined;
  if (Array.isArray(v)) return v.map((x) => sinVacios(x) ?? null);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sinVacios(x)]).filter(([, x]) => x !== undefined));
  }
  return v;
}

/** Devuelve una copia de `base` con los campos editables sustituidos por los de `textos`. */
export function aplicarTextos(base, textos, soloTraducibles = false) {
  const resultado = structuredClone(base ?? {});
  for (const def of CAMPOS) {
    if (soloTraducibles && def.traducible === false) continue;
    const v = limpiar(def, leer(textos, def.ruta), soloTraducibles);
    if (v === undefined) continue;
    if (soloTraducibles) {
      escribir(resultado, def.ruta, sinVacios(v));
      continue;
    }
    // Un campo opcional vacío se elimina para que la plantilla no lo pinte.
    if (v === '' && def.opcional) escribir(resultado, def.ruta, undefined);
    else escribir(resultado, def.ruta, v);
  }
  return JSON.parse(JSON.stringify(resultado));
}
