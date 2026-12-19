-- =====================================================================
-- 0068 — Ready for Meta App Review and TikTok developer review
--
--  1. Feeder/MetaFlow "Connect with Facebook" (Facebook Login for Business):
--     a connection remembers the Facebook user and how it was made.
--  2. Lingo "Connect WhatsApp" (Embedded Signup, official Cloud API):
--     one WhatsApp Business number per customer, token in Vault.
--  3. Meta data deletion / deauthorize callbacks: one function removes the
--     person's tokens in every product and logs a confirmation code.
--  4. Emails queued by the database (trial reminders, free access…) go out
--     at once instead of waiting for the next admin action.
--  5. Website content: company details, support@ email, About link, the
--     unfinished Services section hidden, Lingo's FAQ without the QR link.
--
-- Nothing here deletes customer data. Safe to run again.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Facebook Login for Business (Feeder, MetaFlow)
-- ---------------------------------------------------------------------
alter table feeder.meta_connections add column if not exists meta_user_id text check (meta_user_id ~ '^[0-9]{1,30}$');
alter table feeder.meta_connections add column if not exists connected_via text not null default 'token' check (connected_via in ('token', 'login'));
create index if not exists meta_connections_meta_user_idx on feeder.meta_connections (meta_user_id);
comment on column feeder.meta_connections.meta_user_id is 'The Facebook user (app-scoped ID) who connected with Facebook Login for Business. Used by Meta''s deletion and deauthorize callbacks.';
comment on column feeder.meta_connections.connected_via is 'token: pasted System User token (older way). login: Connect with Facebook.';

-- Saves a "Connect with Facebook" result (server only). Same storage as save_meta_token.
create or replace function feeder.save_meta_login(p_user uuid, p_business text, p_business_name text, p_token text, p_meta_user_id text, p_scopes text[])
returns void
language plpgsql security definer set search_path = feeder, public as $$
begin
  perform feeder.save_meta_token(p_user, p_business, p_token);
  update feeder.meta_connections
     set connected_via = 'login', meta_user_id = nullif(p_meta_user_id, ''), business_name = left(p_business_name, 200),
         scopes = coalesce(p_scopes, '{}'), updated_at = now()
   where user_id = p_user;
end $$;
revoke execute on function feeder.save_meta_login(uuid, text, text, text, text, text[]) from public, anon, authenticated;
grant execute on function feeder.save_meta_login(uuid, text, text, text, text, text[]) to service_role;

-- ---------------------------------------------------------------------
-- 2. WhatsApp Embedded Signup (Lingo)
-- ---------------------------------------------------------------------
create table if not exists lingo.whatsapp_cloud (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  waba_id          text not null check (waba_id ~ '^[0-9]{5,30}$'),
  phone_number_id  text not null check (phone_number_id ~ '^[0-9]{5,30}$'),
  display_phone    text check (char_length(display_phone) <= 40),
  verified_name    text check (char_length(verified_name) <= 200),
  business_id      text check (business_id ~ '^[0-9]{5,30}$'),
  meta_user_id     text check (meta_user_id ~ '^[0-9]{1,30}$'),
  token_secret_id  uuid,
  status           text not null default 'connected' check (status in ('connected', 'problem')),
  problem          text check (char_length(problem) <= 1000),
  connected_at     timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table lingo.whatsapp_cloud is 'A customer''s WhatsApp Business number connected with Embedded Signup (official Cloud API). The business token is in Vault (token_secret_id).';
create index if not exists whatsapp_cloud_meta_user_idx on lingo.whatsapp_cloud (meta_user_id);
alter table lingo.whatsapp_cloud enable row level security;
drop policy if exists own_read on lingo.whatsapp_cloud;
create policy own_read on lingo.whatsapp_cloud for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete on lingo.whatsapp_cloud from anon, authenticated;
grant select on lingo.whatsapp_cloud to authenticated;
grant all on lingo.whatsapp_cloud to service_role;

create or replace function lingo.save_whatsapp_cloud(p_user uuid, p jsonb, p_token text) returns void
language plpgsql security definer set search_path = lingo, public as $$
declare v_id uuid;
begin
  if p_token is null or char_length(btrim(p_token)) < 40 or btrim(p_token) ~ '\s' then raise exception 'token'; end if;
  select token_secret_id into v_id from lingo.whatsapp_cloud where user_id = p_user;
  if v_id is null then
    v_id := vault.create_secret(btrim(p_token), 'lingo_wa_' || replace(gen_random_uuid()::text, '-', ''), 'Lingo: a customer''s WhatsApp Cloud API token');
  else
    perform vault.update_secret(v_id, btrim(p_token));
  end if;
  insert into lingo.whatsapp_cloud (user_id, waba_id, phone_number_id, display_phone, verified_name, business_id, meta_user_id, token_secret_id, status, problem, connected_at, updated_at)
  values (p_user, p ->> 'waba_id', p ->> 'phone_number_id', p ->> 'display_phone', p ->> 'verified_name', nullif(p ->> 'business_id', ''), nullif(p ->> 'meta_user_id', ''), v_id, 'connected', null, now(), now())
  on conflict (user_id) do update set
    waba_id = excluded.waba_id, phone_number_id = excluded.phone_number_id, display_phone = excluded.display_phone,
    verified_name = excluded.verified_name, business_id = excluded.business_id, meta_user_id = excluded.meta_user_id,
    token_secret_id = excluded.token_secret_id, status = 'connected', problem = null, connected_at = now(), updated_at = now();
end $$;

create or replace function lingo.whatsapp_cloud_token(p_user uuid) returns text
language sql stable security definer set search_path = lingo, public as $$
  select s.decrypted_secret from lingo.whatsapp_cloud w join vault.decrypted_secrets s on s.id = w.token_secret_id where w.user_id = p_user;
$$;

create or replace function lingo.remove_whatsapp_cloud(p_user uuid) returns void
language plpgsql security definer set search_path = lingo, public as $$
declare v_id uuid;
begin
  select token_secret_id into v_id from lingo.whatsapp_cloud where user_id = p_user;
  if v_id is not null then delete from vault.secrets where id = v_id; end if;
  delete from lingo.whatsapp_cloud where user_id = p_user;
end $$;

revoke execute on function lingo.save_whatsapp_cloud(uuid, jsonb, text), lingo.whatsapp_cloud_token(uuid), lingo.remove_whatsapp_cloud(uuid) from public, anon, authenticated;
grant execute on function lingo.save_whatsapp_cloud(uuid, jsonb, text), lingo.whatsapp_cloud_token(uuid), lingo.remove_whatsapp_cloud(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 3. Meta data deletion and deauthorize callbacks (www.retexia.com/api/connect/meta/…)
-- ---------------------------------------------------------------------
create table if not exists public.meta_deletion_requests (
  code          text primary key check (code ~ '^[0-9a-f]{16}$'),
  kind          text not null check (kind in ('deletion', 'deauthorize')),
  user_hash     text not null,
  removed       jsonb not null default '{}'::jsonb,
  status        text not null default 'completed' check (status in ('completed')),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz not null default now()
);
comment on table public.meta_deletion_requests is 'Meta data deletion and deauthorize callbacks: a confirmation code and what was removed. Only a hash of the Facebook user ID is kept.';
alter table public.meta_deletion_requests enable row level security;
revoke all on public.meta_deletion_requests from anon, authenticated;
grant select on public.meta_deletion_requests to service_role;

-- Removes the Facebook user's tokens in every product (Post, Feeder/MetaFlow, Lingo) and returns a code.
create or replace function public.meta_platform_removed(p_meta_user_id text, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := left(replace(gen_random_uuid()::text, '-', ''), 16);
  v_post int := 0;
  v_feeder int := 0;
  v_lingo int := 0;
  r record;
begin
  if p_meta_user_id !~ '^[0-9]{1,30}$' or p_kind not in ('deletion', 'deauthorize') then
    raise exception 'bad request' using errcode = '22023';
  end if;

  -- Post: tokens deleted; on "deletion" the account rows too.
  delete from vault.secrets where id in (select token_secret_id from post.social_accounts where meta_user_id = p_meta_user_id and token_secret_id is not null);
  if p_kind = 'deletion' then
    delete from post.social_accounts where meta_user_id = p_meta_user_id;
  else
    update post.social_accounts set token_secret_id = null, status = 'disconnected', enabled = false where meta_user_id = p_meta_user_id;
  end if;
  get diagnostics v_post = row_count;

  -- Feeder and MetaFlow (Connect with Facebook).
  for r in select user_id from feeder.meta_connections where meta_user_id = p_meta_user_id loop
    perform feeder.remove_meta_connection(r.user_id);
    v_feeder := v_feeder + 1;
  end loop;

  -- Lingo (WhatsApp Embedded Signup).
  for r in select user_id from lingo.whatsapp_cloud where meta_user_id = p_meta_user_id loop
    perform lingo.remove_whatsapp_cloud(r.user_id);
    v_lingo := v_lingo + 1;
  end loop;

  insert into public.meta_deletion_requests (code, kind, user_hash, removed)
  values (v_code, p_kind, encode(sha256(convert_to(p_meta_user_id, 'UTF8')), 'hex'),
          jsonb_build_object('post_accounts', v_post, 'feeder_connections', v_feeder, 'whatsapp_numbers', v_lingo));
  return v_code;
end $$;
revoke execute on function public.meta_platform_removed(text, text) from public, anon, authenticated;
grant execute on function public.meta_platform_removed(text, text) to service_role;

-- The public status page (www.retexia.com/data-deletion/status?code=…): only the date and what was removed.
create or replace function public.meta_deletion_status(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('kind', kind, 'completed_at', completed_at, 'removed', removed) from public.meta_deletion_requests where code = p_code),
    (select jsonb_build_object('kind', 'deletion', 'completed_at', created_at, 'removed', '{}'::jsonb) from post.events
      where type = 'data_deletion' and payload ->> 'confirmation_code' = p_code limit 1)
  )
  where p_code ~ '^[0-9a-f]{16}$';
$$;
revoke execute on function public.meta_deletion_status(text) from public;
grant execute on function public.meta_deletion_status(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Emails queued by the database go out at once
--    (admin.retexia.com/api/notifications/dispatch, key = post_cron_key)
-- ---------------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'vault')
     and not exists (select 1 from vault.decrypted_secrets where name = 'email_tick_url') then
    perform vault.create_secret('https://admin.retexia.com/api/notifications/dispatch', 'email_tick_url');
  end if;
end $$;

create or replace function public.kick_email_dispatch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null or not exists (select 1 from pg_namespace where nspname = 'vault') then
    return;
  end if;
  execute $q$select (select decrypted_secret from vault.decrypted_secrets where name = 'email_tick_url'),
                    (select decrypted_secret from vault.decrypted_secrets where name = 'post_cron_key')$q$
    into v_url, v_key;
  if v_url is null or v_key is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 30000)'
    using v_url, jsonb_build_object('Content-Type', 'application/json', 'X-Retexia-Key', v_key), '{}'::jsonb;
end;
$$;
revoke execute on function public.kick_email_dispatch() from public, anon, authenticated;
grant execute on function public.kick_email_dispatch() to service_role;

create or replace function public.push_rows_added() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from added where channel = 'push') then
    perform public.kick_push_dispatch();
  end if;
  if exists (select 1 from added where channel = 'email') then
    perform public.kick_email_dispatch();
  end if;
  return null;
end;
$$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('retexia-email-retry', '* * * * *', $c$
      select public.kick_email_dispatch()
       where exists (select 1 from public.notifications_outbox
                      where channel = 'email' and status = 'pending' and attempts < 5
                        and created_at > now() - interval '3 days');
    $c$);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Website content
-- ---------------------------------------------------------------------
update public.site_settings
   set address = 'No. 238/7, Rendapola Road, Thalangama North, Battaramulla 10120, Sri Lanka',
       contact_email = 'support@retexia.com'
 where id = 1;

-- Same company name, address and email in every page text (Refund policy, Contact, product FAQs…).
update public.page_sections
   set content = replace(replace(replace(content::text,
         'Retexia (Pvt) Ltd', 'RETEXIA (PVT) LTD'),
         'admin@retexia.com', 'support@retexia.com'),
         'Thalangama North, Battaramulla"', 'Thalangama North, Battaramulla 10120, Sri Lanka"')::jsonb
 where content::text ~ '(Retexia \(Pvt\) Ltd|admin@retexia\.com|Thalangama North, Battaramulla")';
update public.page_sections
   set content = jsonb_set(content, '{body}', to_jsonb(replace(content ->> 'body', 'Thalangama North, Battaramulla' || chr(10), 'Thalangama North, Battaramulla 10120, Sri Lanka' || chr(10))))
 where content ? 'body' and content ->> 'body' like '%Thalangama North, Battaramulla' || chr(10) || '%';
update public.faqs set answer = replace(answer, 'admin@retexia.com', 'support@retexia.com') where answer like '%admin@retexia.com%';

-- "About" goes to the About page.
update public.navigation_items set href = '/about' where href = '/#about';

-- Custom websites and apps: hidden until there is a real page for them.
update public.page_sections set is_visible = false
 where type = 'services' and page_id = (select id from public.pages where slug = '');

-- Lingo connects only through Meta's official sign-up (no QR link).
update public.faqs
   set answer = 'No. You connect your WhatsApp Business number to Lingo through Meta''s official WhatsApp Business Platform, with Meta''s sign-up window, in a few clicks. You can use the number your customers already know or a new one, and we help you do it.'
 where question = 'Do I need a new WhatsApp number?' and answer like '%QR code%';
