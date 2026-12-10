// Lógica del panel /admin (navegador). Las llamadas a Supabase están todas en ./supabase.mjs.
// Los datos del cliente se pintan siempre con textContent/value, nunca con innerHTML.
import { leer } from './campos.mjs';
import { crearSupabase } from './supabase.mjs';

export function iniciarPanel() {
  const cfg = JSON.parse(document.getElementById('panel-config').textContent);
  const supabase = crearSupabase({ url: cfg.supabaseUrl, clave: cfg.supabaseKey });
  const CLAVE_SESION = `panel-sesion:${cfg.web}`;
  const $ = (id) => document.getElementById(id);

  let sesion = JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null');
  let borrador = null;
  let fila = null;
  let idiomaActivo = cfg.principal;
  let cambios = false;

  // ---------- Utilidades de interfaz ----------
  function h(tag, attrs = {}, ...hijos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of hijos.flat()) if (c != null && c !== false) el.append(c);
    return el;
  }

  function aviso(texto, tipo = 'ok') {
    const el = $('panel-estado');
    el.dataset.tipo = tipo;
    el.textContent = texto;
  }

  function mostrar(vista) {
    for (const id of ['panel-login', 'panel-editor', 'panel-nueva-clave']) $(id).hidden = id !== vista;
    $('panel-cuenta').hidden = vista === 'panel-login';
  }

  const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca');

  // ---------- Sesión ----------
  function guardarSesion(d) {
    sesion = {
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expira: Date.now() + ((d.expires_in ?? 3600) - 60) * 1000,
      email: d.user?.email ?? sesion?.email,
    };
    localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  }

  function borrarSesion() {
    sesion = null;
    localStorage.removeItem(CLAVE_SESION);
  }

  function sesionCaducada() {
    borrarSesion();
    mostrar('panel-login');
    return new Error('Tu sesión ha caducado. Vuelve a entrar.');
  }

  /** Token válido (lo renueva si ha caducado). */
  async function token() {
    if (!sesion) throw sesionCaducada();
    if (Date.now() > sesion.expira) {
      try {
        guardarSesion(await supabase.refrescar(sesion.refresh_token));
      } catch {
        throw sesionCaducada();
      }
    }
    return sesion.access_token;
  }

  /** Ejecuta una llamada con el token del usuario; si Supabase lo rechaza, vuelve al login. */
  async function conSesion(llamada) {
    try {
      return await llamada(await token());
    } catch (error) {
      if (error.estado === 401) throw sesionCaducada();
      throw error;
    }
  }

  // ---------- Datos ----------
  async function cargar() {
    fila = await conSesion((t) => supabase.leerWeb(t, cfg.web));
    if (!fila) throw new Error('Tu usuario no tiene acceso a esta web.');
    borrador = fila.borrador && typeof fila.borrador === 'object' ? fila.borrador : {};
    for (const lang of cfg.idiomas) {
      if (!borrador[lang] || typeof borrador[lang] !== 'object') borrador[lang] = structuredClone(cfg.inicial[lang] ?? {});
    }
    cambios = false;
    pintarEditor();
  }

  /** Lee/escribe en borrador[lang] siguiendo un camino de claves e índices, creando lo que falte. */
  const valor = (lang, camino) => camino.reduce((o, k) => (o == null ? undefined : o[k]), borrador[lang]);
  function fijar(lang, camino, v) {
    let o = borrador[lang];
    camino.slice(0, -1).forEach((k, i) => {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = typeof camino[i + 1] === 'number' ? [] : {};
      o = o[k];
    });
    o[camino.at(-1)] = v;
  }

  function marcarCambios() {
    cambios = true;
    $('panel-fechas').textContent = textoFechas() + ' · Cambios sin guardar';
  }

  const textoFechas = () => `Última publicación: ${fecha(fila.publicado_en)} · Borrador guardado: ${fecha(fila.actualizado_en)}`;

  /**
   * Operación sobre una lista del idioma principal (añadir, quitar, mover). Se repite en las
   * traducciones para que cada texto traducido siga emparejado con su original (van por posición).
   */
  function operarLista(camino, operacion) {
    const largo = (valor(cfg.principal, camino) ?? []).length;
    for (const lang of cfg.idiomas) {
      let lista = valor(lang, camino);
      if (!Array.isArray(lista)) {
        lista = [];
        fijar(lang, camino, lista);
      }
      if (lang !== cfg.principal) while (lista.length < largo) lista.push(null);
      operacion(lista, lang === cfg.principal);
    }
    marcarCambios();
    pintarEditor();
  }

  function vacio(def) {
    if (def.elemento === 'texto') return '';
    return Object.fromEntries(def.elemento.map((s) => [s.clave, s.tipo === 'lista' ? [] : '']));
  }

  // ---------- Formulario ----------
  let contador = 0;
  function pintarCampo(def, camino, lang, etiqueta = def.etiqueta) {
    const traduciendo = lang !== cfg.principal;
    if (traduciendo && def.traducible === false) return null;

    if (def.tipo === 'lista') return pintarLista(def, camino, lang);

    const id = `c${++contador}`;
    const original = traduciendo ? valor(cfg.principal, camino) : undefined;
    const atributos = {
      id,
      value: valor(lang, camino) ?? '',
      maxlength: def.max,
      pattern: def.patron,
      required: !def.opcional && !traduciendo,
      placeholder: traduciendo ? original ?? '' : null,
      oninput: (ev) => {
        fijar(lang, camino, ev.target.value);
        marcarCambios();
      },
    };
    const control = def.tipo === 'parrafo' ? h('textarea', { ...atributos, rows: 4 }) : h('input', { ...atributos, type: 'text' });
    return h('div', { class: 'campo' },
      h('label', { for: id }, etiqueta, def.opcional && !traduciendo ? h('span', { class: 'nota' }, ' (opcional)') : null),
      control,
      def.ayuda && !traduciendo ? h('p', { class: 'original' }, def.ayuda) : null,
      traduciendo && original ? h('p', { class: 'original' }, `Original: ${original}`) : null,
    );
  }

  function pintarLista(def, camino, lang) {
    const principal = lang === cfg.principal;
    const lista = valor(cfg.principal, camino) ?? [];
    const cont = h('div', { class: 'lista' });
    if (!lista.length) cont.append(h('p', { class: 'nota' }, principal ? 'No hay ninguno todavía.' : 'Primero añádelos en el idioma principal.'));

    lista.forEach((_, i) => {
      const titulo = `${def.etiqueta} ${i + 1}`;
      const caja = h('fieldset', { class: 'elemento' }, h('legend', {}, titulo));
      if (def.elemento === 'texto') {
        caja.append(pintarCampo({ tipo: 'texto', max: def.max }, [...camino, i], lang, 'Texto'));
      } else {
        for (const sub of def.elemento) {
          const nodo = pintarCampo(sub, [...camino, i, sub.clave], lang);
          if (nodo) caja.append(nodo);
        }
      }
      if (principal) {
        caja.append(h('div', { class: 'elemento__botones' },
          h('button', { type: 'button', class: 'boton boton--secundario boton--peq', disabled: i === 0, 'aria-label': `Subir ${titulo}`,
            onclick: () => operarLista(camino, (l) => l.splice(i - 1, 0, ...l.splice(i, 1))) }, '↑ Subir'),
          h('button', { type: 'button', class: 'boton boton--secundario boton--peq', disabled: i === lista.length - 1, 'aria-label': `Bajar ${titulo}`,
            onclick: () => operarLista(camino, (l) => l.splice(i + 1, 0, ...l.splice(i, 1))) }, '↓ Bajar'),
          h('button', { type: 'button', class: 'boton boton--peligro boton--peq', 'aria-label': `Eliminar ${titulo}`,
            onclick: () => {
              if (confirm(`¿Eliminar "${titulo}"? Se quitará también de las traducciones.`)) operarLista(camino, (l) => l.splice(i, 1));
            } }, 'Eliminar'),
        ));
      }
      cont.append(caja);
    });

    if (principal && lista.length < (def.maxElementos ?? 100)) {
      cont.append(h('button', { type: 'button', class: 'boton boton--secundario boton--peq',
        onclick: () => operarLista(camino, (l, esPrincipal) => l.push(esPrincipal ? vacio(def) : null)) }, `+ Añadir ${def.etiqueta.toLowerCase()}`));
    }
    return cont;
  }

  function pintarEditor() {
    const abiertos = new Set([...document.querySelectorAll('details.grupo[open]')].map((d) => d.dataset.grupo));
    contador = 0;

    const idiomasEl = $('panel-idiomas');
    idiomasEl.replaceChildren(...(cfg.idiomas.length > 1
      ? cfg.idiomas.map((lang) => h('button', {
          type: 'button', class: 'boton boton--secundario boton--peq', 'aria-pressed': String(lang === idiomaActivo),
          onclick: () => { idiomaActivo = lang; pintarEditor(); },
        }, cfg.nombresIdioma[lang] ?? lang))
      : []));

    const grupos = cfg.grupos.map((g) => {
      const campos = g.campos.filter((def) => {
        if (idiomaActivo !== cfg.principal && def.traducible === false) return false;
        if (def.tipo !== 'lista' || def.siempre) return true;
        return (leer(borrador[cfg.principal], def.ruta) ?? []).length > 0;
      });
      if (!campos.length) return null;
      const cuerpo = h('div', { class: 'grupo__cuerpo' }, campos.map((def) => pintarCampo(def, def.ruta.split('.'), idiomaActivo)));
      return h('details', { class: 'grupo', 'data-grupo': g.titulo, open: abiertos.has(g.titulo) || abiertos.size === 0 && g === cfg.grupos[0] },
        h('summary', {}, g.titulo), cuerpo);
    });
    $('panel-grupos').replaceChildren(...grupos.filter(Boolean));
    $('panel-fechas').textContent = textoFechas() + (cambios ? ' · Cambios sin guardar' : '');
    mostrar('panel-editor');
  }

  // ---------- Acciones ----------
  function validar() {
    const form = $('panel-editor');
    const invalido = form.querySelector(':invalid');
    if (!invalido) return true;
    invalido.closest('details')?.setAttribute('open', '');
    invalido.reportValidity();
    aviso('Revisa el campo marcado antes de guardar.', 'error');
    return false;
  }

  async function guardar() {
    const guardada = await conSesion((t) => supabase.guardarBorrador(t, cfg.web, borrador));
    if (!guardada) throw new Error('No se pudo guardar: tu usuario no tiene acceso a esta web.');
    fila = { ...fila, ...guardada };
    cambios = false;
    $('panel-fechas').textContent = textoFechas();
  }

  async function conBotones(accion) {
    const botones = [$('panel-guardar'), $('panel-publicar')];
    botones.forEach((b) => (b.disabled = true));
    try {
      await accion();
    } catch (error) {
      aviso(error.message, 'error');
    } finally {
      botones.forEach((b) => (b.disabled = false));
    }
  }

  $('panel-guardar').addEventListener('click', () => {
    if (!validar()) return;
    conBotones(async () => {
      await guardar();
      aviso('Borrador guardado. La web todavía no ha cambiado: pulsa "Publicar en la web" cuando quieras.');
    });
  });

  $('panel-publicar').addEventListener('click', () => {
    if (!validar()) return;
    if (!confirm('¿Publicar los cambios en la web? Serán visibles para todo el mundo en uno o dos minutos.')) return;
    conBotones(async () => {
      await guardar();
      const cuando = await conSesion((t) => supabase.publicar(t, cfg.web));
      fila.publicado_en = cuando;
      $('panel-fechas').textContent = textoFechas();
      aviso('¡Publicado! La web se está actualizando y los cambios se verán en uno o dos minutos.');
    });
  });

  $('panel-login').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      guardarSesion(await supabase.entrar($('login-email').value.trim(), $('login-clave').value));
      $('login-clave').value = '';
      aviso('');
      await cargar();
    } catch (error) {
      aviso(error.message, 'error');
    }
  });

  $('panel-salir').addEventListener('click', async () => {
    if (cambios && !confirm('Tienes cambios sin guardar. ¿Salir de todas formas?')) return;
    try { await supabase.salir(sesion.access_token); } catch { /* la sesión se borra igualmente */ }
    borrarSesion();
    cambios = false;
    aviso('Has salido del panel.');
    mostrar('panel-login');
  });

  $('panel-clave').addEventListener('click', () => mostrar('panel-nueva-clave'));
  $('nueva-clave-cancelar').addEventListener('click', () => mostrar(borrador ? 'panel-editor' : 'panel-login'));
  $('panel-nueva-clave').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await conSesion((t) => supabase.cambiarClave(t, $('nueva-clave').value));
      $('nueva-clave').value = '';
      aviso('Contraseña cambiada.');
      mostrar('panel-editor');
    } catch (error) {
      aviso(error.message, 'error');
    }
  });

  window.addEventListener('beforeunload', (ev) => {
    if (cambios) ev.preventDefault();
  });

  // ---------- Arranque ----------
  if (sesion) {
    cargar().catch((error) => {
      aviso(error.message, 'error');
      mostrar('panel-login');
    });
  } else {
    mostrar('panel-login');
  }
}
