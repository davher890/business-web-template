// Browser logic of the /admin panel. Every Supabase call goes through ./supabase.mjs.
// Client data is always rendered with textContent/value, never innerHTML.
// Texts shown to the client are in Spanish. Classes "campo" and "boton*" come from the site's global.css.
import { getPath } from './fields.mjs';
import { createSupabase } from './supabase.mjs';

export function startPanel() {
  const config = JSON.parse(document.getElementById('panel-config').textContent);
  const supabase = createSupabase({ url: config.supabaseUrl, key: config.supabaseKey });
  const SESSION_KEY = `panel-session:${config.site}`;
  const $ = (id) => document.getElementById(id);

  let session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  let draft = null;
  let site = null;
  let activeLanguage = config.mainLanguage;
  let dirty = false;

  // ---------- UI helpers ----------
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'class') node.className = v;
      else if (k === 'value') node.value = v;
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children.flat()) if (child != null && child !== false) node.append(child);
    return node;
  }

  function notify(text, kind = 'ok') {
    const status = $('panel-status');
    status.dataset.kind = kind;
    status.textContent = text;
  }

  function show(view) {
    for (const id of ['panel-login', 'panel-editor', 'panel-password']) $(id).hidden = id !== view;
    $('panel-account').hidden = view === 'panel-login';
  }

  const formatDate = (iso) => (iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca');
  const refreshDates = () => {
    $('panel-dates').textContent = `Última publicación: ${formatDate(site.published_at)} · Borrador guardado: ${formatDate(site.updated_at)}`
      + (dirty ? ' · Cambios sin guardar' : '');
  };

  // ---------- Session ----------
  function saveSession(data) {
    session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires: Date.now() + ((data.expires_in ?? 3600) - 60) * 1000,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    session = null;
    localStorage.removeItem(SESSION_KEY);
  }

  function sessionExpired() {
    clearSession();
    show('panel-login');
    return new Error('Tu sesión ha caducado. Vuelve a entrar.');
  }

  /** A valid access token (refreshed when it has expired). */
  async function accessToken() {
    if (!session) throw sessionExpired();
    if (Date.now() > session.expires) {
      try {
        saveSession(await supabase.refreshSession(session.refresh_token));
      } catch {
        throw sessionExpired();
      }
    }
    return session.access_token;
  }

  /** Runs a call with the user's token; if Supabase rejects the token, goes back to the login form. */
  async function withSession(call) {
    try {
      return await call(await accessToken());
    } catch (error) {
      if (error.status === 401) throw sessionExpired();
      throw error;
    }
  }

  // ---------- Data ----------
  async function load() {
    site = await withSession((token) => supabase.getSite(token, config.site));
    if (!site) throw new Error('Tu usuario no tiene acceso a esta web.');
    draft = site.draft && typeof site.draft === 'object' ? site.draft : {};
    for (const lang of config.languages) {
      if (!draft[lang] || typeof draft[lang] !== 'object') draft[lang] = structuredClone(config.initial[lang] ?? {});
    }
    dirty = false;
    render();
  }

  /** Reads/writes draft[lang] along a path of keys and indexes, creating whatever is missing. */
  const valueAt = (lang, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), draft[lang]);
  function setValueAt(lang, path, value) {
    let o = draft[lang];
    path.slice(0, -1).forEach((k, i) => {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = typeof path[i + 1] === 'number' ? [] : {};
      o = o[k];
    });
    o[path.at(-1)] = value;
  }

  function markDirty() {
    dirty = true;
    refreshDates();
  }

  /**
   * Runs an operation (add, remove, move) on a main-language list and repeats it on every
   * translation, so each translated text stays paired with its original (they match by position).
   */
  function updateList(path, operation) {
    const length = (valueAt(config.mainLanguage, path) ?? []).length;
    for (const lang of config.languages) {
      let list = valueAt(lang, path);
      if (!Array.isArray(list)) {
        list = [];
        setValueAt(lang, path, list);
      }
      if (lang !== config.mainLanguage) while (list.length < length) list.push(null);
      operation(list, lang === config.mainLanguage);
    }
    markDirty();
    render();
  }

  function emptyItem(def) {
    if (def.item === 'text') return '';
    return Object.fromEntries(def.item.map((sub) => [sub.key, sub.type === 'list' ? [] : '']));
  }

  // ---------- Form ----------
  let idCounter = 0;
  function renderField(def, path, lang, label = def.label) {
    const translating = lang !== config.mainLanguage;
    if (translating && def.translatable === false) return null;
    if (def.type === 'list') return renderList(def, path, lang);

    const id = `f${++idCounter}`;
    const original = translating ? valueAt(config.mainLanguage, path) : undefined;
    const attrs = {
      id,
      value: valueAt(lang, path) ?? '',
      maxlength: def.max,
      pattern: def.pattern,
      required: !def.optional && !translating,
      placeholder: translating ? original ?? '' : null,
      oninput: (event) => {
        setValueAt(lang, path, event.target.value);
        markDirty();
      },
    };
    const input = def.type === 'paragraph' ? el('textarea', { ...attrs, rows: 4 }) : el('input', { ...attrs, type: 'text' });
    return el('div', { class: 'campo' },
      el('label', { for: id }, label, def.optional && !translating ? el('span', { class: 'note' }, ' (opcional)') : null),
      input,
      def.help && !translating ? el('p', { class: 'hint' }, def.help) : null,
      translating && original ? el('p', { class: 'hint' }, `Original: ${original}`) : null,
    );
  }

  function renderList(def, path, lang) {
    const isMain = lang === config.mainLanguage;
    const items = valueAt(config.mainLanguage, path) ?? [];
    const container = el('div', { class: 'list' });
    if (!items.length) container.append(el('p', { class: 'note' }, isMain ? 'No hay ninguno todavía.' : 'Primero añádelos en el idioma principal.'));

    items.forEach((_, i) => {
      const title = `${def.label} ${i + 1}`;
      const box = el('fieldset', { class: 'item' }, el('legend', {}, title));
      if (def.item === 'text') {
        box.append(renderField({ type: 'text', max: def.max }, [...path, i], lang, 'Texto'));
      } else {
        for (const sub of def.item) {
          const node = renderField(sub, [...path, i, sub.key], lang);
          if (node) box.append(node);
        }
      }
      if (isMain) {
        box.append(el('div', { class: 'item__buttons' },
          el('button', { type: 'button', class: 'boton boton--secundario small', disabled: i === 0, 'aria-label': `Subir ${title}`,
            onclick: () => updateList(path, (list) => list.splice(i - 1, 0, ...list.splice(i, 1))) }, '↑ Subir'),
          el('button', { type: 'button', class: 'boton boton--secundario small', disabled: i === items.length - 1, 'aria-label': `Bajar ${title}`,
            onclick: () => updateList(path, (list) => list.splice(i + 1, 0, ...list.splice(i, 1))) }, '↓ Bajar'),
          el('button', { type: 'button', class: 'boton small danger', 'aria-label': `Eliminar ${title}`,
            onclick: () => {
              if (confirm(`¿Eliminar "${title}"? Se quitará también de las traducciones.`)) updateList(path, (list) => list.splice(i, 1));
            } }, 'Eliminar'),
        ));
      }
      container.append(box);
    });

    if (isMain && items.length < (def.maxItems ?? 100)) {
      container.append(el('button', { type: 'button', class: 'boton boton--secundario small',
        onclick: () => updateList(path, (list, isMainList) => list.push(isMainList ? emptyItem(def) : null)) }, `+ Añadir ${def.label.toLowerCase()}`));
    }
    return container;
  }

  function render() {
    const open = new Set([...document.querySelectorAll('details.group[open]')].map((d) => d.dataset.group));
    idCounter = 0;

    $('panel-languages').replaceChildren(...(config.languages.length > 1
      ? config.languages.map((lang) => el('button', {
          type: 'button', class: 'boton boton--secundario small', 'aria-pressed': String(lang === activeLanguage),
          onclick: () => { activeLanguage = lang; render(); },
        }, config.languageNames[lang] ?? lang))
      : []));

    const groups = config.groups.map((group, index) => {
      const fields = group.fields.filter((def) => {
        if (activeLanguage !== config.mainLanguage && def.translatable === false) return false;
        if (def.type !== 'list' || def.always) return true;
        return (getPath(draft[config.mainLanguage], def.path) ?? []).length > 0;
      });
      if (!fields.length) return null;
      const body = el('div', { class: 'group__body' }, fields.map((def) => renderField(def, def.path.split('.'), activeLanguage)));
      return el('details', { class: 'group', 'data-group': group.title, open: open.has(group.title) || (open.size === 0 && index === 0) },
        el('summary', {}, group.title), body);
    });
    $('panel-groups').replaceChildren(...groups.filter(Boolean));
    refreshDates();
    show('panel-editor');
  }

  // ---------- Actions ----------
  function validate() {
    const invalid = $('panel-editor').querySelector(':invalid');
    if (!invalid) return true;
    invalid.closest('details')?.setAttribute('open', '');
    invalid.reportValidity();
    notify('Revisa el campo marcado antes de guardar.', 'error');
    return false;
  }

  async function save() {
    const saved = await withSession((token) => supabase.saveDraft(token, config.site, draft));
    if (!saved) throw new Error('No se pudo guardar: tu usuario no tiene acceso a esta web.');
    site = { ...site, ...saved };
    dirty = false;
    refreshDates();
  }

  async function withButtonsDisabled(action) {
    const buttons = [$('panel-save'), $('panel-publish')];
    buttons.forEach((b) => (b.disabled = true));
    try {
      await action();
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }

  $('panel-save').addEventListener('click', () => {
    if (!validate()) return;
    withButtonsDisabled(async () => {
      await save();
      notify('Borrador guardado. La web todavía no ha cambiado: pulsa "Publicar en la web" cuando quieras.');
    });
  });

  $('panel-publish').addEventListener('click', () => {
    if (!validate()) return;
    if (!confirm('¿Publicar los cambios en la web? Serán visibles para todo el mundo en uno o dos minutos.')) return;
    withButtonsDisabled(async () => {
      await save();
      site.published_at = await withSession((token) => supabase.publish(token, config.site));
      refreshDates();
      notify('¡Publicado! La web se está actualizando y los cambios se verán en uno o dos minutos.');
    });
  });

  $('panel-login').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      saveSession(await supabase.signIn($('login-email').value.trim(), $('login-password').value));
      $('login-password').value = '';
      notify('');
      await load();
    } catch (error) {
      notify(error.message, 'error');
    }
  });

  $('panel-sign-out').addEventListener('click', async () => {
    if (dirty && !confirm('Tienes cambios sin guardar. ¿Salir de todas formas?')) return;
    try { await supabase.signOut(session.access_token); } catch { /* the local session is cleared anyway */ }
    clearSession();
    dirty = false;
    notify('Has salido del panel.');
    show('panel-login');
  });

  $('panel-change-password').addEventListener('click', () => show('panel-password'));
  $('new-password-cancel').addEventListener('click', () => show(draft ? 'panel-editor' : 'panel-login'));
  $('panel-password').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await withSession((token) => supabase.changePassword(token, $('new-password').value));
      $('new-password').value = '';
      notify('Contraseña cambiada.');
      show('panel-editor');
    } catch (error) {
      notify(error.message, 'error');
    }
  });

  window.addEventListener('beforeunload', (event) => {
    if (dirty) event.preventDefault();
  });

  // ---------- Start ----------
  if (session) {
    load().catch((error) => {
      notify(error.message, 'error');
      show('panel-login');
    });
  } else {
    show('panel-login');
  }
}
