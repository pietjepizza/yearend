-- Pulse: private media (applied as migration "pulse_media").
-- Films and other large pieces of content (for example an HTML teaser) are kept apart from the deck content, so
-- they are only downloaded by the presenter screens, once. Like pulse_content, the table has no policies and no
-- grants: it can only be read and written through these functions, and only with the presenter key.
--   rpc pulse_get_media(p_key, p_id)                  the HTML of one item
--   rpc pulse_media_list(p_key)                       { id: sha256 } of everything stored, to upload only changes
--   rpc pulse_set_media(p_key, p_id, p_html, p_sha)   store or replace one item
-- Upload with `npm run content:push`: it uploads media/<id>.html for every "film" step in questions.json.

create table if not exists public.pulse_media (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  html text not null,
  sha text not null,
  updated_at timestamptz not null default now()
);
alter table public.pulse_media enable row level security;
revoke all on public.pulse_media from anon, authenticated;

create or replace function public.pulse_get_media(p_key text, p_id text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not pulse_key_ok(p_key) then raise exception 'wrong presenter key' using errcode = '42501'; end if;
  return (select html from pulse_media where id = p_id);
end;
$$;

create or replace function public.pulse_media_list(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not pulse_key_ok(p_key) then raise exception 'wrong presenter key' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(id, sha) from pulse_media), '{}'::jsonb);
end;
$$;

create or replace function public.pulse_set_media(p_key text, p_id text, p_html text, p_sha text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not pulse_key_ok(p_key) then raise exception 'wrong presenter key' using errcode = '42501'; end if;
  if p_html is null or length(p_html) > 20000000 then raise exception 'media too large'; end if;
  insert into pulse_media (id, html, sha, updated_at) values (p_id, p_html, coalesce(p_sha, ''), now())
  on conflict (id) do update set html = excluded.html, sha = excluded.sha, updated_at = now();
end;
$$;

revoke all on function public.pulse_get_media(text, text) from public;
revoke all on function public.pulse_media_list(text) from public;
revoke all on function public.pulse_set_media(text, text, text, text) from public;
grant execute on function public.pulse_get_media(text, text) to anon, authenticated;
grant execute on function public.pulse_media_list(text) to anon, authenticated;
grant execute on function public.pulse_set_media(text, text, text, text) to anon, authenticated;
