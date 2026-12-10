// ÚNICO punto de acceso a Supabase. Lo usan el panel (/admin, navegador), la integración al compilar
// y scripts/alta-panel.mjs. Sin dependencias: Auth y REST (PostgREST) con fetch.
//
// Claves: vale tanto el formato nuevo (sb_publishable_… / sb_secret_…) como el antiguo (JWT anon / service_role).
// La clave va siempre en "apikey"; solo si es un JWT antiguo se repite como Bearer (las nuevas no lo admiten).
// Con sesión de usuario, el Bearer es el token del usuario y la RLS decide qué puede hacer.

/** Mensajes de Supabase Auth que verá el cliente, en español. */
const MENSAJES = {
  'Invalid login credentials': 'Email o contraseña incorrectos.',
  'Email not confirmed': 'Tu email aún no está confirmado.',
  'New password should be different from the old password.': 'La contraseña nueva debe ser distinta de la actual.',
};

export class ErrorSupabase extends Error {
  constructor(mensaje, estado, datos) {
    super(MENSAJES[mensaje] ?? mensaje);
    this.estado = estado;
    this.datos = datos;
  }
}

/**
 * @param {{ url: string, clave: string }} opciones  clave = publishable/anon (navegador y compilación) o secret/service_role (solo scripts locales)
 */
export function crearSupabase({ url, clave }) {
  const base = url.replace(/\/$/, '');
  const esJwt = clave.startsWith('eyJ');

  async function pedir(ruta, { metodo = 'GET', cuerpo, token, cabeceras = {} } = {}) {
    const bearer = token ?? (esJwt ? clave : null);
    const respuesta = await fetch(`${base}${ruta}`, {
      method: metodo,
      headers: {
        apikey: clave,
        ...(bearer && { Authorization: `Bearer ${bearer}` }),
        ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        ...cabeceras,
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const texto = await respuesta.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch { datos = texto; }
    if (!respuesta.ok) {
      const mensaje = datos?.error_description || datos?.msg || datos?.message || `Error ${respuesta.status}`;
      throw new ErrorSupabase(mensaje, respuesta.status, datos);
    }
    return datos;
  }

  const web = (id) => `id=eq.${encodeURIComponent(id)}`;

  return {
    // ---------- Público (clave publishable/anon) ----------
    /** Textos publicados de una web ({ es: {…}, en: {…} }) o null. Lo usa la integración al compilar. */
    datosPublicados: (id) => pedir('/rest/v1/rpc/web_datos_publicados', { metodo: 'POST', cuerpo: { p_web: id } }),

    // ---------- Sesión del cliente (panel) ----------
    entrar: (email, password) => pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email, password } }),
    refrescar: (refreshToken) => pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', cuerpo: { refresh_token: refreshToken } }),
    salir: (token) => pedir('/auth/v1/logout', { metodo: 'POST', cuerpo: {}, token }),
    cambiarClave: (token, password) => pedir('/auth/v1/user', { metodo: 'PUT', cuerpo: { password }, token }),

    /** Fila de la web si el usuario es admin de ella (si no, null: la RLS la oculta). */
    async leerWeb(token, id) {
      const filas = await pedir(`/rest/v1/web_sitios?${web(id)}&select=nombre,borrador,publicado_en,actualizado_en`, { token });
      return filas[0] ?? null;
    },
    async guardarBorrador(token, id, borrador) {
      const filas = await pedir(`/rest/v1/web_sitios?${web(id)}`, {
        metodo: 'PATCH', cuerpo: { borrador }, token, cabeceras: { Prefer: 'return=representation' },
      });
      return filas[0] ?? null;
    },
    /** Copia el borrador a publicado y lanza la recompilación. Devuelve la fecha de publicación. */
    publicar: (token, id) => pedir('/rest/v1/rpc/web_publicar', { metodo: 'POST', cuerpo: { p_web: id }, token }),

    // ---------- Administración (clave secret/service_role: SOLO scripts locales) ----------
    async existeWeb(id) {
      return (await pedir(`/rest/v1/web_sitios?${web(id)}&select=id`)).length > 0;
    },
    crearWeb: (fila) => pedir('/rest/v1/web_sitios', { metodo: 'POST', cuerpo: fila }),
    guardarDeployHook: (id, url) => pedir('/rest/v1/web_privado', {
      metodo: 'POST', cuerpo: { web_id: id, deploy_hook: url }, cabeceras: { Prefer: 'resolution=merge-duplicates' },
    }),
    crearUsuario: (email, password) => pedir('/auth/v1/admin/users', { metodo: 'POST', cuerpo: { email, password, email_confirm: true } }),
    async buscarUsuario(email) {
      for (let pagina = 1; ; pagina++) {
        const { users = [] } = await pedir(`/auth/v1/admin/users?page=${pagina}&per_page=1000`);
        const usuario = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (usuario || users.length < 1000) return usuario ?? null;
      }
    },
    darAcceso: (id, userId) => pedir('/rest/v1/web_admins', {
      metodo: 'POST', cuerpo: { web_id: id, user_id: userId }, cabeceras: { Prefer: 'resolution=ignore-duplicates' },
    }),
  };
}
