-- Admin panel for business-web-template, in its own Postgres schema: web.
-- Run it in the Supabase SQL Editor (once per project; it is safe to run again).
-- THEN: Project Settings → Data API → "Exposed schemas" → add "web" (otherwise the API cannot see it).
--
-- Model (client-facing messages stay in Spanish):
--   web.sites         one row per client site. draft = what the client edits; published = what the site reads at build time.
--                     Both shaped { "es": {…texts…}, "en": {…} } (only the fields in plantilla/admin/fields.mjs).
--   web.admins        which users (Supabase Auth) can edit which site.
--   web.deploy_hooks  Cloudflare Pages deploy hook of each site (only read by the database, never by the browser).

create extension if not exists pg_net with schema extensions;

create schema if not exists web;
grant usage on schema web to anon, authenticated, service_role;

create table if not exists web.sites (
  id           text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  name         text not null,
  draft        jsonb not null default '{}'::jsonb,
  published    jsonb,
  updated_at   timestamptz not null default now(),
  published_at timestamptz,
  constraint sites_draft_is_object check (jsonb_typeof(draft) = 'object'),
  constraint sites_draft_size check (octet_length(draft::text) < 300000)
);

create table if not exists web.admins (
  site_id text not null references web.sites (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (site_id, user_id)
);

create table if not exists web.deploy_hooks (
  site_id text primary key references web.sites (id) on delete cascade,
  url     text not null check (url ~ '^https://')
);

alter table web.sites        enable row level security;
alter table web.admins       enable row level security;
alter table web.deploy_hooks enable row level security;

-- Table privileges. The browser (anon/authenticated) can only read its own sites and change the draft;
-- service_role (scripts/admin-setup.mjs, on your machine) can do everything.
revoke all on web.sites, web.admins, web.deploy_hooks from anon, authenticated;
grant select on web.sites, web.admins to authenticated;
grant update (draft) on web.sites to authenticated;
grant all on web.sites, web.admins, web.deploy_hooks to service_role;

create or replace function web.is_admin(p_site text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from web.admins where site_id = p_site and user_id = auth.uid());
$$;

drop policy if exists "admins read their site" on web.sites;
create policy "admins read their site" on web.sites
  for select to authenticated using (web.is_admin(id));

drop policy if exists "admins edit their draft" on web.sites;
create policy "admins edit their draft" on web.sites
  for update to authenticated using (web.is_admin(id)) with check (web.is_admin(id));

drop policy if exists "users see their own access" on web.admins;
create policy "users see their own access" on web.admins
  for select to authenticated using (user_id = auth.uid());

-- Timestamp of the last draft edit.
create or replace function web.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists touch_updated_at on web.sites;
create trigger touch_updated_at before update of draft on web.sites
  for each row execute function web.touch_updated_at();

-- Published texts of a site. Called by the build with the publishable key:
-- they are the same texts already visible on the site, nothing private.
create or replace function web.published_content(p_site text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select published from web.sites where id = p_site;
$$;

-- Publish: copies draft to published and calls the site's Cloudflare Pages deploy hook.
-- At most once a minute, to save builds (500/month on the free plan).
create or replace function web.publish(p_site text)
returns timestamptz
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_hook text;
  v_last timestamptz;
begin
  if not web.is_admin(p_site) then
    raise exception 'No tienes permiso para publicar esta web' using errcode = '42501';
  end if;
  select published_at into v_last from web.sites where id = p_site for update;
  if v_last > now() - interval '1 minute' then
    raise exception 'Acabas de publicar. Espera un minuto antes de volver a hacerlo.' using errcode = 'P0001';
  end if;
  update web.sites set published = draft, published_at = now() where id = p_site;
  select url into v_hook from web.deploy_hooks where site_id = p_site;
  if v_hook is not null then
    perform net.http_post(url := v_hook, body := '{}'::jsonb);
  end if;
  return now();
end $$;

revoke all on function web.is_admin(text), web.touch_updated_at(), web.published_content(text), web.publish(text) from public, anon, authenticated;
grant execute on function web.published_content(text) to anon, authenticated, service_role;
grant execute on function web.publish(text) to authenticated;
grant execute on function web.is_admin(text) to authenticated;
