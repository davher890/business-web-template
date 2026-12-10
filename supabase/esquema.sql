-- Panel de administración de business-web-template.
-- Ejecútalo en el SQL Editor de Supabase (una vez por proyecto; se puede repetir sin romper nada).
-- Todo lleva el prefijo web_ para convivir con otras tablas del mismo proyecto.
--
-- Modelo:
--   web_sitios   una fila por web de cliente. borrador = lo que edita el cliente; publicado = lo que lee la web al compilar.
--                Ambos con la forma { "es": {…textos…}, "en": {…} } (solo los campos de plantilla/admin/campos.mjs).
--   web_admins   qué usuarios (Supabase Auth) pueden editar qué web.
--   web_privado  deploy hook de Cloudflare Pages de cada web (solo lo lee la base de datos, nunca el navegador).

create extension if not exists pg_net with schema extensions;

create table if not exists public.web_sitios (
  id             text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  nombre         text not null,
  borrador       jsonb not null default '{}'::jsonb,
  publicado      jsonb,
  actualizado_en timestamptz not null default now(),
  publicado_en   timestamptz,
  constraint web_sitios_borrador_objeto check (jsonb_typeof(borrador) = 'object'),
  constraint web_sitios_borrador_tamano check (octet_length(borrador::text) < 300000)
);

create table if not exists public.web_admins (
  web_id  text not null references public.web_sitios (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (web_id, user_id)
);

create table if not exists public.web_privado (
  web_id      text primary key references public.web_sitios (id) on delete cascade,
  deploy_hook text check (deploy_hook ~ '^https://')
);

alter table public.web_sitios  enable row level security;
alter table public.web_admins  enable row level security;
alter table public.web_privado enable row level security;

-- Permisos de tabla: el navegador (anon/authenticated) solo puede leer sus webs y cambiar el borrador.
revoke all on public.web_sitios, public.web_admins, public.web_privado from anon, authenticated;
grant select on public.web_sitios, public.web_admins to authenticated;
grant update (borrador) on public.web_sitios to authenticated;

create or replace function public.web_es_admin(p_web text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.web_admins where web_id = p_web and user_id = auth.uid());
$$;

drop policy if exists "admins leen su web" on public.web_sitios;
create policy "admins leen su web" on public.web_sitios
  for select to authenticated using (public.web_es_admin(id));

drop policy if exists "admins editan su borrador" on public.web_sitios;
create policy "admins editan su borrador" on public.web_sitios
  for update to authenticated using (public.web_es_admin(id)) with check (public.web_es_admin(id));

drop policy if exists "cada uno ve sus webs" on public.web_admins;
create policy "cada uno ve sus webs" on public.web_admins
  for select to authenticated using (user_id = auth.uid());

-- Fecha de la última edición del borrador.
create or replace function public.web_sitios_tocar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end $$;
drop trigger if exists web_sitios_tocar on public.web_sitios;
create trigger web_sitios_tocar before update of borrador on public.web_sitios
  for each row execute function public.web_sitios_tocar();

-- Textos publicados de una web. La llama la integración al compilar, con la clave anon:
-- son los mismos textos que ya se ven en la web, no hay nada privado.
create or replace function public.web_datos_publicados(p_web text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select publicado from public.web_sitios where id = p_web;
$$;

-- Publicar: copia el borrador a publicado y lanza el deploy hook de Cloudflare Pages.
-- Como mucho una vez por minuto, para no gastar compilaciones (500/mes en el plan gratuito).
create or replace function public.web_publicar(p_web text)
returns timestamptz
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_hook text;
  v_ultima timestamptz;
begin
  if not public.web_es_admin(p_web) then
    raise exception 'No tienes permiso para publicar esta web' using errcode = '42501';
  end if;
  select publicado_en into v_ultima from public.web_sitios where id = p_web for update;
  if v_ultima > now() - interval '1 minute' then
    raise exception 'Acabas de publicar. Espera un minuto antes de volver a hacerlo.' using errcode = 'P0001';
  end if;
  update public.web_sitios set publicado = borrador, publicado_en = now() where id = p_web;
  select deploy_hook into v_hook from public.web_privado where web_id = p_web;
  if v_hook is not null then
    perform net.http_post(url := v_hook, body := '{}'::jsonb);
  end if;
  return now();
end $$;

revoke all on function public.web_es_admin(text), public.web_datos_publicados(text), public.web_publicar(text) from public, anon, authenticated;
grant execute on function public.web_datos_publicados(text) to anon, authenticated;
grant execute on function public.web_publicar(text) to authenticated;
grant execute on function public.web_es_admin(text) to authenticated;
