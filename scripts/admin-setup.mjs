#!/usr/bin/env node
// Registers a client site in the admin panel (Supabase) and creates its user.
//
// Usage (from this folder, Node 22, with SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY in .env):
//   node --env-file=.env scripts/admin-setup.mjs ../peluqueria-lola-web cliente@correo.es [--hook https://api.cloudflare.com/.../deploy_hooks/...]
//
// What it does:
//   1. Adds the "admin" block (URL and publishable key, both public) to the client's negocio.json if missing.
//   2. Creates the site row with its current texts as draft and as published (an existing row is left untouched).
//   3. Stores the Cloudflare Pages deploy hook (with --hook).
//   4. Creates the user (unless it exists) with a random password and grants access to the site.
// The secret key is only used here, on your machine: never put it in a repo, the site or a chat.
// Legacy keys work too: anon as PUBLISHABLE and service_role as SECRET.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { randomBytes } from 'node:crypto';
import { extractTexts } from '../plantilla/admin/fields.mjs';
import { createSupabase } from '../plantilla/admin/supabase.mjs';

const [repo, email, ...rest] = process.argv.slice(2);
const hookIndex = rest.indexOf('--hook');
const hook = hookIndex >= 0 ? rest[hookIndex + 1] : null;
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env;
if (!repo || !email || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY) {
  console.error('Uso: node --env-file=.env scripts/admin-setup.mjs <carpeta-del-cliente> <email> [--hook <url>]');
  console.error('(.env con SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY y SUPABASE_SECRET_KEY)');
  process.exit(1);
}
if (hook && !hook.startsWith('https://')) throw new Error('El deploy hook debe empezar por https://');
const supabaseUrl = SUPABASE_URL.replace(/\/$/, '');
const supabase = createSupabase({ url: supabaseUrl, key: SUPABASE_SECRET_KEY });

// 1. Client data
const dataDir = resolve(repo, 'src/data');
const businessFile = `${dataDir}/negocio.json`;
if (!existsSync(businessFile)) throw new Error(`No encuentro ${businessFile}`);
const business = JSON.parse(readFileSync(businessFile, 'utf-8'));
const siteId = business.admin?.site ?? basename(resolve(repo)).replace(/-web$/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
if (!business.admin) {
  business.admin = { supabaseUrl, supabaseKey: SUPABASE_PUBLISHABLE_KEY, site: siteId };
  writeFileSync(businessFile, JSON.stringify(business, null, 2) + '\n');
  console.log(`· Añadido el bloque "admin" a ${businessFile} (haz commit y push en el repo del cliente).`);
}

const languages = business.web?.idiomas?.length ? business.web.idiomas : [business.web?.idioma || 'es'];
const texts = Object.fromEntries(languages.map((lang, i) => {
  if (i === 0) return [lang, extractTexts(business)];
  const file = `${dataDir}/negocio.${lang}.json`;
  return [lang, existsSync(file) ? extractTexts(JSON.parse(readFileSync(file, 'utf-8')), true) : {}];
}));

// 2. Site
if (await supabase.siteExists(siteId)) {
  console.log(`· La web "${siteId}" ya estaba dada de alta: no toco sus textos.`);
} else {
  await supabase.createSite({ id: siteId, name: business.negocio?.nombre ?? siteId, texts });
  console.log(`· Web "${siteId}" creada con sus textos actuales.`);
}

// 3. Deploy hook
if (hook) {
  await supabase.saveDeployHook(siteId, hook);
  console.log('· Deploy hook guardado: "Publicar" regenerará la web en Cloudflare Pages.');
}

// 4. User
let password = randomBytes(12).toString('base64url');
let user;
try {
  user = await supabase.createUser(email, password);
} catch (error) {
  user = await supabase.findUser(email);
  if (!user) throw error;
  password = null;
  console.log(`· El usuario ${email} ya existía: conserva su contraseña.`);
}
await supabase.grantAccess(siteId, user.id);

const siteUrl = (business.web?.url ?? '').replace(/\/$/, '');
console.log(`\nListo. Panel: ${siteUrl}/admin`);
console.log(`Usuario: ${email}`);
if (password) console.log(`Contraseña inicial: ${password}   (dásela al cliente en persona; puede cambiarla en el panel)`);
