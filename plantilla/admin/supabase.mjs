// The ONLY place that talks to Supabase. Used by the panel (/admin, browser), by the build (build.mjs)
// and by scripts/admin-setup.mjs. No dependencies: Auth and REST (PostgREST) through fetch.
//
// Tables and functions live in the Postgres schema "web" (supabase/schema.sql), which must be exposed
// in the Data API; PostgREST picks it from the Accept-Profile / Content-Profile headers.
//
// Keys: both the new format (sb_publishable_… / sb_secret_…) and the legacy one (anon / service_role JWT)
// work. The key always goes in "apikey"; only a legacy JWT is repeated as Bearer (new keys reject that).
// With a user session the Bearer is the user's token and row level security decides what they can do.

const SCHEMA = 'web';
const SITE_COLUMNS = 'name,draft,published_at,updated_at';

/** Supabase Auth messages the client may see, in Spanish. */
const MESSAGES = {
  'Invalid login credentials': 'Email o contraseña incorrectos.',
  'Email not confirmed': 'Tu email aún no está confirmado.',
  'New password should be different from the old password.': 'La contraseña nueva debe ser distinta de la actual.',
};

export class SupabaseError extends Error {
  constructor(message, status, data) {
    super(MESSAGES[message] ?? message);
    this.status = status;
    this.data = data;
  }
}

/**
 * @param {{ url: string, key: string }} options  key = publishable/anon (browser and build) or secret/service_role (local scripts only)
 */
export function createSupabase({ url, key }) {
  const base = url.replace(/\/$/, '');
  const isJwt = key.startsWith('eyJ');

  async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
    const bearer = token ?? (isJwt ? key : null);
    const profile = path.startsWith('/rest/') ? { 'Accept-Profile': SCHEMA, 'Content-Profile': SCHEMA } : {};
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        apikey: key,
        ...(bearer && { Authorization: `Bearer ${bearer}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...profile,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!response.ok) {
      const message = data?.code === 'PGRST106'
        ? `El esquema "${SCHEMA}" no está expuesto en Supabase: Project Settings → Data API → Exposed schemas → añade "${SCHEMA}".`
        : data?.error_description || data?.msg || data?.message || `Error ${response.status}`;
      throw new SupabaseError(message, response.status, data);
    }
    return data;
  }

  const bySite = (id) => `id=eq.${encodeURIComponent(id)}`;

  return {
    // ---------- Public (publishable/anon key) ----------
    /** Published texts of a site ({ es: {…}, en: {…} }) or null. Used by the build. */
    publishedContent: (siteId) => request('/rest/v1/rpc/published_content', { method: 'POST', body: { p_site: siteId } }),

    // ---------- Client session (panel) ----------
    signIn: (email, password) => request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }),
    refreshSession: (refreshToken) => request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refreshToken } }),
    signOut: (token) => request('/auth/v1/logout', { method: 'POST', body: {}, token }),
    changePassword: (token, password) => request('/auth/v1/user', { method: 'PUT', body: { password }, token }),

    /** The site row if the user is one of its admins (otherwise null: row level security hides it). */
    async getSite(token, siteId) {
      const rows = await request(`/rest/v1/sites?${bySite(siteId)}&select=${SITE_COLUMNS}`, { token });
      return rows[0] ?? null;
    },
    async saveDraft(token, siteId, draft) {
      const rows = await request(`/rest/v1/sites?${bySite(siteId)}&select=${SITE_COLUMNS}`, {
        method: 'PATCH', body: { draft }, token, headers: { Prefer: 'return=representation' },
      });
      return rows[0] ?? null;
    },
    /** Copies the draft to published and triggers a rebuild. Returns the publication date. */
    publish: (token, siteId) => request('/rest/v1/rpc/publish', { method: 'POST', body: { p_site: siteId }, token }),

    // ---------- Administration (secret/service_role key: local scripts ONLY) ----------
    async siteExists(siteId) {
      return (await request(`/rest/v1/sites?${bySite(siteId)}&select=id`)).length > 0;
    },
    createSite: ({ id, name, texts }) => request('/rest/v1/sites', { method: 'POST', body: { id, name, draft: texts, published: texts } }),
    saveDeployHook: (siteId, hookUrl) => request('/rest/v1/deploy_hooks', {
      method: 'POST', body: { site_id: siteId, url: hookUrl }, headers: { Prefer: 'resolution=merge-duplicates' },
    }),
    createUser: (email, password) => request('/auth/v1/admin/users', { method: 'POST', body: { email, password, email_confirm: true } }),
    async findUser(email) {
      for (let page = 1; ; page++) {
        const { users = [] } = await request(`/auth/v1/admin/users?page=${page}&per_page=1000`);
        const user = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (user || users.length < 1000) return user ?? null;
      }
    },
    grantAccess: (siteId, userId) => request('/rest/v1/admins', {
      method: 'POST', body: { site_id: siteId, user_id: userId }, headers: { Prefer: 'resolution=ignore-duplicates' },
    }),
  };
}
