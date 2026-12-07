-- =====================================================================
-- 0059 — Bulk create reads Facebook Instant Form leads itself
--
-- Instead of downloading each form's leads from Leads Center and dropping the
-- files in, Bulk create (feeder.retexia.com) reads them straight from Facebook
-- with the seller's own Meta connection. This table remembers, per form, up to
-- which lead it already put into a courier file, so the next build takes only
-- the new leads. Only the position is kept: no names, phones or addresses.
-- Safe to run again. Run after 0058.
-- =====================================================================

create table if not exists feeder.lead_pulls (
  user_id      uuid not null references auth.users (id) on delete cascade,
  form_id      text not null check (form_id ~ '^[0-9]{5,25}$'),
  page_id      text not null check (page_id ~ '^[0-9]{5,25}$'),
  form_name    text,
  -- The newest lead already in a courier file (Facebook's created_time).
  pulled_until timestamptz,
  -- Lead ids created in that same second (so none is taken twice or skipped).
  edge_ids     text[] not null default '{}' check (cardinality(edge_ids) <= 200),
  -- Facebook's leads_count when it was pulled: unchanged = nothing new to read.
  leads_count  integer,
  updated_at   timestamptz not null default now(),
  primary key (user_id, form_id)
);
comment on table feeder.lead_pulls is 'Bulk create: up to which Instant Form lead each form was already put into a courier file (position only, no lead data).';

alter table feeder.lead_pulls enable row level security;
drop policy if exists own_read on feeder.lead_pulls;
create policy own_read on feeder.lead_pulls for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on feeder.lead_pulls from anon, authenticated;
grant select on feeder.lead_pulls to authenticated;
grant all on feeder.lead_pulls to service_role;
