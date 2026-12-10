// Fields the client can edit from /admin. This is the ONLY list: it is used by the panel (browser),
// by the build (build.mjs) and by scripts/admin-setup.mjs. Anything not listed here (web, estilo,
// photos, form, analytics, legal, address…) still comes from the client's src/data/negocio.json.
//
// `path` points into the client's negocio.json, so it keeps that file's (Spanish) keys.
// `label` and `help` are shown to the client, so they are in Spanish.
//
// Types: text (one line), paragraph (several lines), list (of texts or of objects).
// translatable: false → only edited in the main language (phone, email…).
// always: true → the list is shown even when empty (otherwise only if the business already uses it).

const serviceItem = [
  { key: 'nombre', label: 'Nombre', type: 'text', max: 120 },
  { key: 'descripcion', label: 'Descripción', type: 'paragraph', max: 500, optional: true },
  { key: 'precio', label: 'Precio', type: 'text', max: 40, optional: true, help: 'Ej.: 25 €, desde 30 €, Consultar' },
];

export const GROUPS = [
  {
    title: 'Portada',
    fields: [
      { path: 'negocio.eslogan', label: 'Frase principal', type: 'text', max: 140 },
      { path: 'negocio.descripcion', label: 'Descripción', type: 'paragraph', max: 700, help: 'También es la descripción que muestra Google.' },
      { path: 'destacados', label: 'Puntos destacados', type: 'list', item: 'text', max: 140, maxItems: 8, always: true },
    ],
  },
  {
    title: 'Contacto',
    fields: [
      { path: 'contacto.telefono', label: 'Teléfono', type: 'text', max: 30, translatable: false, optional: true },
      { path: 'contacto.whatsapp', label: 'WhatsApp', type: 'text', max: 15, translatable: false, optional: true, pattern: '^[0-9]*$', help: 'Solo números, con 34 delante. Ej.: 34600123456' },
      { path: 'contacto.mensajeWhatsapp', label: 'Mensaje inicial de WhatsApp', type: 'text', max: 200, optional: true },
      { path: 'contacto.email', label: 'Email', type: 'text', max: 120, translatable: false, optional: true, pattern: '^$|^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
    ],
  },
  {
    title: 'Horario',
    fields: [
      {
        path: 'horario', label: 'Horario', type: 'list', maxItems: 14, always: true,
        item: [
          { key: 'dias', label: 'Días', type: 'text', max: 60 },
          { key: 'horas', label: 'Horas', type: 'text', max: 80 },
        ],
      },
    ],
  },
  { title: 'Servicios', fields: [{ path: 'servicios', label: 'Servicio', type: 'list', maxItems: 60, item: serviceItem }] },
  {
    title: 'Carta',
    fields: [
      {
        path: 'carta', label: 'Sección de la carta', type: 'list', maxItems: 20,
        item: [
          { key: 'seccion', label: 'Nombre de la sección', type: 'text', max: 80 },
          { key: 'platos', label: 'Plato', type: 'list', maxItems: 60, item: serviceItem },
        ],
      },
    ],
  },
  {
    title: 'Preguntas frecuentes',
    fields: [
      {
        path: 'preguntas', label: 'Pregunta', type: 'list', maxItems: 20, always: true,
        item: [
          { key: 'pregunta', label: 'Pregunta', type: 'text', max: 200 },
          { key: 'respuesta', label: 'Respuesta', type: 'paragraph', max: 1500 },
        ],
      },
    ],
  },
];

export const FIELDS = GROUPS.flatMap((group) => group.fields);

export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {});
  o[keys.at(-1)] = value;
}

const DEFAULT_MAX = { text: 200, paragraph: 1500 };

/** Normalises a value against its definition: trims texts and drops unknown keys or wrong types. */
export function clean(def, value, translationsOnly = false) {
  if (def.type === 'list') {
    if (!Array.isArray(value)) return undefined;
    const list = value.slice(0, def.maxItems ?? 100);
    if (def.item === 'text') {
      return list.map((v) => clean({ type: 'text', max: def.max }, v) ?? '');
    }
    return list.map((item) => {
      const out = {};
      for (const sub of def.item) {
        if (translationsOnly && sub.translatable === false) continue;
        const v = clean(sub, item?.[sub.key], translationsOnly);
        if (v !== undefined) out[sub.key] = v;
      }
      return out;
    });
  }
  if (typeof value !== 'string') return undefined;
  return value.trim().slice(0, def.max ?? DEFAULT_MAX[def.type] ?? 200);
}

/** Extracts only the editable fields from some data (negocio.json or negocio.<lang>.json). */
export function extractTexts(data, translationsOnly = false) {
  const texts = {};
  for (const def of FIELDS) {
    if (translationsOnly && def.translatable === false) continue;
    const v = clean(def, getPath(data, def.path), translationsOnly);
    if (v !== undefined) setPath(texts, def.path, v);
  }
  return texts;
}

/**
 * In a translation an empty text means "not translated": it is removed (or set to null inside a
 * list, so positions stay aligned) and the site falls back to the main-language text.
 */
function withoutEmpty(v) {
  if (v === '') return undefined;
  if (Array.isArray(v)) return v.map((x) => withoutEmpty(x) ?? null);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withoutEmpty(x)]).filter(([, x]) => x !== undefined));
  }
  return v;
}

/** Returns a copy of `base` with its editable fields replaced by those in `texts`. */
export function applyTexts(base, texts, translationsOnly = false) {
  const result = structuredClone(base ?? {});
  for (const def of FIELDS) {
    if (translationsOnly && def.translatable === false) continue;
    const v = clean(def, getPath(texts, def.path), translationsOnly);
    if (v === undefined) continue;
    if (translationsOnly) {
      setPath(result, def.path, withoutEmpty(v));
      continue;
    }
    // An empty optional field is removed so the template does not render it.
    if (v === '' && def.optional) setPath(result, def.path, undefined);
    else setPath(result, def.path, v);
  }
  return JSON.parse(JSON.stringify(result));
}
