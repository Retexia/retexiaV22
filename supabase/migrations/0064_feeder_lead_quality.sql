-- =====================================================================
-- 0064 — Scale → Lead quality
--
-- The seller uploads their daily order file. Retexia matches each order to its
-- Facebook Instant Form lead (by phone and product, in memory), gives the lead a
-- status (Intake, Converted, Lost, Not qualified) and, after the seller approves,
-- sends it to Meta with the Conversions API so the ads find more real buyers.
--
-- Kept: lead ids (as text: long numbers must not be rounded), form, ad, product,
-- status and the events sent. NOT kept: names, phone numbers or addresses.
-- Safe to run again. Run after 0063.
-- =====================================================================

-- The dataset each Facebook Page's lead events go to.
create table if not exists feeder.lq_settings (
  user_id    uuid not null references auth.users (id) on delete cascade,
  page_id    text not null check (page_id ~ '^[0-9]{5,25}$'),
  dataset_id text not null check (dataset_id ~ '^[0-9]{5,25}$'),
  updated_at timestamptz not null default now(),
  primary key (user_id, page_id)
);
comment on table feeder.lq_settings is 'Lead quality: the Meta dataset (Conversions API) for each Facebook Page''s lead events.';

-- One uploaded order file: what the seller said about it and what it would change.
create table if not exists feeder.lq_uploads (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  file_name    text,
  orders       integer not null default 0,
  -- The lead dates the file covers, and whether it is a full export (Not qualified needs both).
  covers_from  timestamptz not null,
  covers_to    timestamptz not null,
  full_export  boolean not null default false,
  -- preview → approved (events made) | discarded
  state        text not null default 'preview' check (state in ('preview', 'approved', 'discarded')),
  -- The match, without personal data: lead ids, statuses, invoice numbers, review items.
  plan         jsonb not null default '{}'::jsonb,
  counts       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  approved_at  timestamptz
);
create index if not exists lq_uploads_user_idx on feeder.lq_uploads (user_id, created_at desc);
comment on table feeder.lq_uploads is 'Lead quality: one uploaded order file (no names, phones or addresses), its preview and approval.';

-- Every lead Retexia has given a status.
create table if not exists feeder.lq_leads (
  user_id         uuid not null references auth.users (id) on delete cascade,
  lead_id         text not null check (lead_id ~ '^[0-9]{5,25}$'),
  page_id         text,
  form_id         text,
  ad_id           text,
  product_id      text,
  product_name    text,
  lead_created_at timestamptz not null,
  -- When Retexia first saw the lead (over 7 days after it was made = saved, never sent).
  first_seen_at   timestamptz not null default now(),
  status          text not null check (status in ('Intake', 'Converted', 'Lost', 'Not qualified')),
  status_since    timestamptz not null default now(),
  -- How many times the status changed (part of each event's id, so Meta drops repeats).
  changes         integer not null default 0,
  intake_sent     boolean not null default false,
  flags           text[] not null default '{}',
  last_upload_id  uuid references feeder.lq_uploads (id) on delete set null,
  updated_at      timestamptz not null default now(),
  primary key (user_id, lead_id)
);
create index if not exists lq_leads_ad_idx on feeder.lq_leads (user_id, ad_id);
comment on table feeder.lq_leads is 'Lead quality: each Instant Form lead''s status (lead id as text, no personal data).';

-- The events for Meta, one row each. event_id is unique: the same file twice sends nothing new.
create table if not exists feeder.lq_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  upload_id   uuid references feeder.lq_uploads (id) on delete set null,
  lead_id     text not null check (lead_id ~ '^[0-9]{5,25}$'),
  dataset_id  text not null check (dataset_id ~ '^[0-9]{5,25}$'),
  event_name  text not null check (event_name in ('Intake', 'Converted', 'Lost', 'Not qualified')),
  event_time  timestamptz not null,
  event_id    text not null,
  state       text not null default 'waiting' check (state in ('waiting', 'sent', 'failed', 'too_old')),
  attempts    integer not null default 0,
  problem     text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, event_id)
);
create index if not exists lq_events_state_idx on feeder.lq_events (user_id, state);
comment on table feeder.lq_events is 'Lead quality: Conversions API events (one per new lead and per real status change), with their send state.';

do $$
declare t text;
begin
  foreach t in array array['lq_settings', 'lq_uploads', 'lq_leads', 'lq_events'] loop
    execute format('alter table feeder.%I enable row level security', t);
    execute format('drop policy if exists own_read on feeder.%I', t);
    execute format('create policy own_read on feeder.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('revoke insert, update, delete on feeder.%I from anon, authenticated', t);
    execute format('grant select on feeder.%I to authenticated', t);
    execute format('grant all on feeder.%I to service_role', t);
  end loop;
end $$;
