#!/usr/bin/env node
// Da de alta una web de cliente en el panel de administración (Supabase) y crea su usuario.
//
// Uso (desde esta carpeta, con Node 22):
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
//   SUPABASE_SECRET_KEY=sb_secret_... \
//   node scripts/alta-panel.mjs ../peluqueria-lola-web cliente@correo.es [--hook https://api.cloudflare.com/.../deploy_hooks/...]
//
// Qué hace:
//   1. Añade el bloque "admin" (URL y clave publishable, que son públicas) al negocio.json del cliente si no lo tiene.
//   2. Crea la fila de la web con sus textos actuales como borrador y como publicado (si ya existe, no la toca).
//   3. Guarda el deploy hook de Cloudflare Pages (si se pasa --hook).
//   4. Crea el usuario (si no existe) con una contraseña aleatoria y le da acceso a la web.
// La secret key solo se usa aquí, en tu ordenador: nunca la pongas en un repo ni en la web.
// (Valen también las claves antiguas: anon como PUBLISHABLE y service_role como SECRET.)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { randomBytes } from 'node:crypto';
import { extraerTextos } from '../plantilla/admin/campos.mjs';
import { crearSupabase } from '../plantilla/admin/supabase.mjs';

const [repo, email, ...resto] = process.argv.slice(2);
const posHook = resto.indexOf('--hook');
const hook = posHook >= 0 ? resto[posHook + 1] : null;
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env;
if (!repo || !email || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY) {
  console.error('Uso: SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… SUPABASE_SECRET_KEY=… node scripts/alta-panel.mjs <carpeta-del-cliente> <email> [--hook <url>]');
  process.exit(1);
}
if (hook && !hook.startsWith('https://')) throw new Error('El deploy hook debe empezar por https://');
const API = SUPABASE_URL.replace(/\/$/, '');
const supabase = crearSupabase({ url: API, clave: SUPABASE_SECRET_KEY });

// 1. Datos del cliente
const carpeta = resolve(repo, 'src/data');
const rutaNegocio = `${carpeta}/negocio.json`;
if (!existsSync(rutaNegocio)) throw new Error(`No encuentro ${rutaNegocio}`);
const negocio = JSON.parse(readFileSync(rutaNegocio, 'utf-8'));
const id = negocio.admin?.web ?? basename(resolve(repo)).replace(/-web$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
if (!negocio.admin) {
  negocio.admin = { supabaseUrl: API, supabaseKey: SUPABASE_PUBLISHABLE_KEY, web: id };
  writeFileSync(rutaNegocio, JSON.stringify(negocio, null, 2) + '\n');
  console.log(`· Añadido el bloque "admin" a ${rutaNegocio} (haz commit y push en el repo del cliente).`);
}

const idiomas = negocio.web?.idiomas?.length ? negocio.web.idiomas : [negocio.web?.idioma || 'es'];
const textos = Object.fromEntries(idiomas.map((lang, i) => {
  if (i === 0) return [lang, extraerTextos(negocio)];
  const ruta = `${carpeta}/negocio.${lang}.json`;
  return [lang, existsSync(ruta) ? extraerTextos(JSON.parse(readFileSync(ruta, 'utf-8')), true) : {}];
}));

// 2. Web
if (await supabase.existeWeb(id)) {
  console.log(`· La web "${id}" ya estaba dada de alta: no toco sus textos.`);
} else {
  await supabase.crearWeb({ id, nombre: negocio.negocio?.nombre ?? id, borrador: textos, publicado: textos });
  console.log(`· Web "${id}" creada con sus textos actuales.`);
}

// 3. Deploy hook
if (hook) {
  await supabase.guardarDeployHook(id, hook);
  console.log('· Deploy hook guardado: "Publicar" regenerará la web en Cloudflare Pages.');
}

// 4. Usuario
let clave = randomBytes(12).toString('base64url');
let usuario;
try {
  usuario = await supabase.crearUsuario(email, clave);
} catch (error) {
  usuario = await supabase.buscarUsuario(email);
  if (!usuario) throw error;
  clave = null;
  console.log(`· El usuario ${email} ya existía: conserva su contraseña.`);
}
await supabase.darAcceso(id, usuario.id);

const url = (negocio.web?.url ?? '').replace(/\/$/, '');
console.log(`\nListo. Panel: ${url}/admin`);
console.log(`Usuario: ${email}`);
if (clave) console.log(`Contraseña inicial: ${clave}   (dásela al cliente en persona; puede cambiarla en el panel)`);
