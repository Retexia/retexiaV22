-- =====================================================================
-- 0057: Retexia Feeder → Scale (feeder.retexia.com/scale).
--
-- Lower cost per lead, more sales, on the seller's own Meta ad accounts
-- (the ones connected in Connections):
--   * every hour: spend, leads and WhatsApp chats per ad (last days), and
--     once a day the hour-by-hour and audience breakdowns (28 / 14 days);
--   * rules against the seller's target (default Rs 100 a result): more
--     budget for ad sets under target, less for the ones over it, pause
--     ads and ad sets that only spend, duplicate winning ads into a fresh
--     ad set, warn about tired ads, optional stop-loss and quiet hours;
--   * Suggest mode (the seller presses Apply) or Auto mode (within limits),
--     every change logged with Undo;
--   * best hours / days, best ages, regions and placements;
--   * WhatsApp orders per ad (Lingo Feeder) for the real cost per order;
--   * a short AI brief every morning.
--
--   feeder.scale_settings  one row per seller: on/off, settings (jsonb), the clock
--   feeder.scale_accounts  the ad accounts Scale watches (currency, time zone, last sync)
--   feeder.scale_objects   campaigns / ad sets / ads (status, budget, creative)
--   feeder.scale_daily     one row per ad per day (spend, impressions, clicks, leads, chats)
--   feeder.scale_hours     one row per account, day and hour (best times)
--   feeder.scale_segments  age + gender, region, placement (last 14 days)
--   feeder.scale_actions   suggestions and changes (with before / after, for Undo)
--   feeder.scale_briefs    the morning brief
--
-- Facebook calls go through feeder.retexia.com: with the seller's own token
-- (Vault) or, for sellers on the older partner way, the n8n gateway
-- "Retexia — Feeder Autopublish" (same allow-list). pg_cron wakes
-- feeder.retexia.com/api/feeder/scale/tick every 5 minutes while anyone has
-- Scale on. Sellers read their own rows; all writes go through the panel
-- (service role). Safe to run again. Run after 0056.
-- =====================================================================

create schema if not exists feeder;

-- ---------------------------------------------------------------------
-- The package: Scale (LKR 3,900 a month), also part of All tools.
-- ---------------------------------------------------------------------
insert into public.packages (product_id, slug, name, tagline, description, price_monthly, price_yearly, setup_fee, cta_label, is_active, is_visible, sort_order)
select p.id, 'scale', 'Scale',
       'Lower cost per lead, more sales: winners get more budget, losers stop',
       'Scale watches your Facebook and Instagram ads every hour against your target cost per lead. It raises the budget of the ad sets that bring cheap leads, lowers or pauses the ones that only spend, duplicates winning ads, shows your best hours, ages, regions and placements, and tells you every morning what to do. Suggest mode or Auto mode, with Undo.',
       3900, 39000, 0, 'Get Scale', true, true,
       coalesce((select max(sort_order) + 1 from public.packages where product_id = p.id), 1)
  from public.products p
 where p.slug = 'feeder'
on conflict (product_id, slug) do update
   set name = excluded.name, tagline = excluded.tagline, description = excluded.description,
       cta_label = excluded.cta_label, is_active = true, is_visible = true, updated_at = now();

delete from public.package_features
 where package_id = (select k.id from public.packages k join public.products p on p.id = k.product_id where p.slug = 'feeder' and k.slug = 'scale');
insert into public.package_features (package_id, label, sort_order)
select k.id, f.label, f.n
  from public.packages k
  join public.products p on p.id = k.product_id and p.slug = 'feeder'
  cross join (values
    (1, 'Your cost per lead against your target, every hour'),
    (2, 'More budget for winners, less for losers, pauses what only spends'),
    (3, 'Duplicates winning ads into a fresh ad set'),
    (4, 'Best hours, days, ages, regions and placements'),
    (5, 'Cost per WhatsApp order with Lingo Feeder'),
    (6, 'A short plan every morning; Suggest or Auto mode, with Undo')
  ) as f(n, label)
 where k.slug = 'scale';

-- All tools opens Scale too.
update public.packages k
   set includes = array_append(k.includes, 'scale'), updated_at = now()
  from public.products p
 where p.id = k.product_id and p.slug = 'feeder' and k.slug = 'all-tools' and not ('scale' = any (k.includes));

insert into public.package_features (package_id, label, sort_order)
select k.id, 'Scale: more budget for winning ads, losers paused, best hours', 5
  from public.packages k
  join public.products p on p.id = k.product_id and p.slug = 'feeder'
 where k.slug = 'all-tools'
   and not exists (select 1 from public.package_features f where f.package_id = k.id and f.label like 'Scale:%');

-- ---------------------------------------------------------------------
-- Settings and the clock (one row per seller)
-- ---------------------------------------------------------------------
create table if not exists feeder.scale_settings (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  enabled        boolean not null default false,
  settings       jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  next_run_at    timestamptz not null default now(),
  locked_until   timestamptz,
  last_run_at    timestamptz,
  problem        text check (char_length(problem) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table feeder.scale_settings is 'Scale: on/off and the seller''s settings (target cost per result, mode, limits, rules; read by apps/panels/lib/feeder/scale/rules.ts readSettings). The clock: next_run_at / locked_until.';

create or replace function feeder.scale_settings_guard() returns trigger
language plpgsql set search_path = feeder, public as $$
begin
  -- Switching it on (or changing the settings) runs it straight away.
  if new.enabled and (tg_op = 'INSERT' or not old.enabled or new.settings is distinct from old.settings) then
    new.next_run_at := now();
    new.problem := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists scale_settings_guard on feeder.scale_settings;
create trigger scale_settings_guard before insert or update on feeder.scale_settings
  for each row execute function feeder.scale_settings_guard();

-- ---------------------------------------------------------------------
-- Ad accounts Scale watches
-- ---------------------------------------------------------------------
create table if not exists feeder.scale_accounts (
  user_id       uuid not null references auth.users (id) on delete cascade,
  account_id    text not null check (account_id ~ '^[0-9]{5,25}$'),
  name          text check (char_length(name) <= 200),
  currency      text not null default 'LKR' check (currency ~ '^[A-Z]{3}$'),
  timezone      text not null default 'Asia/Colombo' check (char_length(timezone) between 3 and 60),
  last_sync_at  timestamptz,
  last_deep_at  timestamptz,
  problem       text check (char_length(problem) <= 500),
  primary key (user_id, account_id)
);
comment on table feeder.scale_accounts is 'Scale: an ad account it watches (currency and time zone from Facebook), and when it last read it. last_deep_at = the daily read of hours and audiences.';

-- ---------------------------------------------------------------------
-- Campaigns, ad sets and ads
-- ---------------------------------------------------------------------
create table if not exists feeder.scale_objects (
  user_id          uuid not null references auth.users (id) on delete cascade,
  id               text not null check (id ~ '^[0-9]{5,25}$'),
  account_id       text not null check (account_id ~ '^[0-9]{5,25}$'),
  level            text not null check (level in ('campaign', 'adset', 'ad')),
  campaign_id      text,
  adset_id         text,
  name             text check (char_length(name) <= 400),
  status           text check (char_length(status) <= 40),
  effective_status text check (char_length(effective_status) <= 40),
  objective        text check (char_length(objective) <= 60),
  daily_budget     numeric(14, 2),
  lifetime_budget  numeric(14, 2),
  frequency_7d     numeric(8, 2),
  created_time     timestamptz,
  thumbnail_url    text check (char_length(thumbnail_url) <= 2000),
  body             text check (char_length(body) <= 2000),
  title            text check (char_length(title) <= 400),
  seen_at          timestamptz not null default now(),
  primary key (user_id, id)
);
comment on table feeder.scale_objects is 'Scale: the seller''s campaigns, ad sets and ads as Facebook last showed them. Budgets in the account currency (not cents).';
create index if not exists scale_objects_account on feeder.scale_objects (user_id, account_id, level);

create table if not exists feeder.scale_daily (
  user_id      uuid not null references auth.users (id) on delete cascade,
  account_id   text not null,
  ad_id        text not null,
  adset_id     text,
  campaign_id  text,
  day          date not null,
  spend        numeric(14, 2) not null default 0,
  impressions  int not null default 0,
  reach        int not null default 0,
  clicks       int not null default 0,
  link_clicks  int not null default 0,
  leads        int not null default 0,
  msgs         int not null default 0,
  primary key (user_id, ad_id, day)
);
comment on table feeder.scale_daily is 'Scale: one ad''s day (in the ad account''s time zone). leads = Instant Form / website leads; msgs = WhatsApp / Messenger chats started. Spend in the account currency.';
create index if not exists scale_daily_account on feeder.scale_daily (user_id, account_id, day);

create table if not exists feeder.scale_hours (
  user_id      uuid not null references auth.users (id) on delete cascade,
  account_id   text not null,
  day          date not null,
  hour         smallint not null check (hour between 0 and 23),
  spend        numeric(14, 2) not null default 0,
  impressions  int not null default 0,
  link_clicks  int not null default 0,
  results      int not null default 0,
  primary key (user_id, account_id, day, hour)
);
comment on table feeder.scale_hours is 'Scale: the whole ad account hour by hour (account time zone), the last 28 days: best hours and days.';

create table if not exists feeder.scale_segments (
  user_id      uuid not null references auth.users (id) on delete cascade,
  account_id   text not null,
  kind         text not null check (kind in ('age_gender', 'region', 'placement')),
  key          text not null check (char_length(key) <= 200),
  spend        numeric(14, 2) not null default 0,
  impressions  int not null default 0,
  link_clicks  int not null default 0,
  results      int not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, account_id, kind, key)
);
comment on table feeder.scale_segments is 'Scale: results by age + gender, region and placement (last 14 days).';

-- ---------------------------------------------------------------------
-- Suggestions and changes
-- ---------------------------------------------------------------------
create table if not exists feeder.scale_actions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  account_id   text not null,
  object_id    text not null,
  level        text not null check (level in ('campaign', 'adset', 'ad')),
  object_name  text check (char_length(object_name) <= 400),
  kind         text not null check (kind in ('budget_up', 'budget_down', 'budget_set', 'pause', 'resume', 'duplicate', 'fatigue')),
  rule         text not null check (char_length(rule) <= 40),
  reason       text check (char_length(reason) <= 1000),
  before       jsonb not null default '{}'::jsonb,
  after        jsonb not null default '{}'::jsonb,
  result       jsonb not null default '{}'::jsonb,
  status       text not null default 'suggested' check (status in ('suggested', 'running', 'done', 'failed', 'dismissed', 'expired', 'undone')),
  source       text not null default 'rule' check (source in ('rule', 'auto', 'seller', 'undo')),
  score        numeric(14, 2) not null default 0,
  error        text check (char_length(error) <= 500),
  undo_of      uuid references feeder.scale_actions (id) on delete set null,
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  done_at      timestamptz
);
comment on table feeder.scale_actions is 'Scale: a suggestion (status suggested) or a change (done / failed), with the object before and after (for Undo). rule = which rule (budget_up, pause_ad, stop_loss, quiet …) or "seller" for a button press. after.resume_at = a pause that ends by itself (stop-loss, quiet hours).';
-- One open suggestion per object and kind.
create unique index if not exists scale_actions_open on feeder.scale_actions (user_id, object_id, kind) where status in ('suggested', 'running');
create index if not exists scale_actions_recent on feeder.scale_actions (user_id, created_at desc);

create table if not exists feeder.scale_briefs (
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,
  summary     text check (char_length(summary) <= 2000),
  tips        jsonb not null default '[]'::jsonb,
  numbers     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  primary key (user_id, day)
);
comment on table feeder.scale_briefs is 'Scale: the morning brief (AI, through the n8n gateway): a summary, 3-5 tips, and the numbers it was written from.';

-- ---------------------------------------------------------------------
-- Fair claiming: each seller at most once at a time.
-- ---------------------------------------------------------------------
create or replace function feeder.scale_claim(p_limit int default 5, p_user uuid default null)
returns setof feeder.scale_settings
language plpgsql security definer set search_path = feeder, public as $$
begin
  return query
  update feeder.scale_settings s
     set locked_until = now() + interval '6 minutes'
   where s.user_id in (
     select c.user_id from feeder.scale_settings c
      where (p_user is not null or c.enabled)
        and (p_user is null or c.user_id = p_user)
        and (p_user is not null or c.next_run_at <= now())
        and (c.locked_until is null or c.locked_until < now())
      order by c.next_run_at
      limit greatest(1, least(p_limit, 50))
      for update skip locked)
  returning s.*;
end $$;

-- Next run: the start of the next hour (+2 minutes), so quiet hours and stop-loss happen on the hour.
create or replace function feeder.scale_release(p_user uuid, p_problem text default null) returns void
language sql security definer set search_path = feeder, public as $$
  update feeder.scale_settings
     set locked_until = null, last_run_at = now(),
         next_run_at = date_trunc('hour', now()) + interval '1 hour 2 minutes',
         problem = nullif(left(p_problem, 500), '')
   where user_id = p_user;
$$;

-- ---------------------------------------------------------------------
-- Security: sellers read their own rows; feeder.retexia.com writes.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['scale_settings', 'scale_accounts', 'scale_objects', 'scale_daily', 'scale_hours', 'scale_segments', 'scale_actions', 'scale_briefs'] loop
    execute format('alter table feeder.%I enable row level security', t);
    execute format('drop policy if exists own_read on feeder.%I', t);
    execute format('create policy own_read on feeder.%I for select to authenticated using (user_id = (select auth.uid()) or (select public.is_privileged()))', t);
    execute format('revoke insert, update, delete on feeder.%I from anon, authenticated', t);
    execute format('grant select on feeder.%I to authenticated', t);
    execute format('grant all on feeder.%I to service_role', t);
  end loop;
end $$;
grant usage on schema feeder to authenticated, service_role;
revoke execute on function feeder.scale_claim(int, uuid), feeder.scale_release(uuid, text) from public, anon, authenticated;
grant execute on function feeder.scale_claim(int, uuid), feeder.scale_release(uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- Clock: every 5 minutes, only while someone's Scale is due, the database
-- wakes feeder.retexia.com/api/feeder/scale/tick (X-Retexia-Key = POST_CRON_KEY).
-- ---------------------------------------------------------------------
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'vault')
     and not exists (select 1 from vault.decrypted_secrets where name = 'feeder_scale_tick_url') then
    perform vault.create_secret('https://feeder.retexia.com/api/feeder/scale/tick', 'feeder_scale_tick_url');
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('retexia-feeder-scale-tick', '*/5 * * * *', $c$
      select net.http_post(
        url := s.url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'X-Retexia-Key', k.key),
        body := '{}'::jsonb,
        timeout_milliseconds := 55000)
      from (select decrypted_secret as url from vault.decrypted_secrets where name = 'feeder_scale_tick_url') s,
           (select decrypted_secret as key from vault.decrypted_secrets where name = 'post_cron_key') k
      where exists (
        select 1 from feeder.scale_settings c
         where c.enabled and c.next_run_at <= now()
           and (c.locked_until is null or c.locked_until < now()));
    $c$);
  else
    raise notice 'pg_cron / pg_net not enabled: enable them (Database → Extensions) and run this file again for Scale.';
  end if;
end $$;
