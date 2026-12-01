-- =====================================================================
-- 0053: Feeder prices: every tool is paid, plus an "All tools" bundle
-- that starts with a paid 14-day trial.
--
--   * Prices (LKR a month, yearly = 10 months):
--       Bulk create v2 1,900 · Autopublish 3,400 · Auto comment 2,900 ·
--       Lingo Feeder 5,900 · All tools 10,900 (all four, 14,100 separately).
--   * The free trials on Bulk create v2 and Lingo Feeder end: new sellers
--     start with the All tools trial (existing trials keep running).
--   * packages.includes: the other packages a package opens (All tools
--     opens the four tools).
--   * packages.trial_price: a trial that costs this much (0 = a free trial).
--     The new request waits for that payment (orders.trial_fee); once paid
--     the trial starts, and the trial fee comes off the first month
--     (orders.setup_fee = -trial_fee: first payment 10,900 - 2,900 = 8,000).
--   * feeder.tool_plan(user, package): 'paid', 'trial' or null, for the
--     jobs that run without the seller (Auto comment, Lingo Feeder limits).
--   * Lingo Feeder AI allowance during a trial: settings.allowance.trial_usd
--     (US$ 1.50, then the lighter AI up to US$ 2).
-- Safe to run again. Run after 0052.
-- =====================================================================

alter table public.packages add column if not exists includes text[] not null default '{}';
alter table public.packages add column if not exists trial_price numeric(12, 2) not null default 0 check (trial_price >= 0);
comment on column public.packages.includes is 'Slugs of the other packages (same product) this package opens, e.g. All tools opens every Feeder tool.';
comment on column public.packages.trial_price is 'Price of the trial (trial_days). 0 = a free trial that starts without payment; more = the trial starts when this is paid, and it comes off the first month.';

alter table public.orders add column if not exists trial_fee numeric(12, 2) not null default 0 check (trial_fee >= 0);
comment on column public.orders.trial_fee is 'A paid trial: what the customer pays to start it (from packages.trial_price). Once paid, setup_fee becomes -trial_fee (taken off the first month).';
grant select (trial_fee) on public.orders to authenticated;

-- ---------------------------------------------------------------------
-- Prices
-- ---------------------------------------------------------------------
update public.packages k
   set price_monthly = v.m, price_yearly = v.y, setup_fee = 0, trial_days = 0, trial_price = 0,
       badge = null, cta_label = v.cta, fine_print = v.fine, updated_at = now()
  from public.products p,
       (values
         ('bulk-import-v2', 1900.00, 19000.00, 'Get Bulk create', 'LKR 1,900 a month, or LKR 19,000 a year (2 months free).'),
         ('autopublish',    3400.00, 34000.00, 'Get Autopublish', 'LKR 3,400 a month, or LKR 34,000 a year (2 months free).'),
         ('auto-comment',   2900.00, 29000.00, 'Get Auto comment', 'LKR 2,900 a month, or LKR 29,000 a year (2 months free). Includes 1,200 AI answers a month; after that your backup replies answer.'),
         ('lingo-feeder',   5900.00, 59000.00, 'Get Lingo Feeder', 'LKR 5,900 a month, or LKR 59,000 a year (2 months free).')
       ) as v(slug, m, y, cta, fine)
 where p.id = k.product_id and p.slug = 'feeder' and k.slug = v.slug;

-- The bundle.
insert into public.packages (product_id, slug, name, tagline, description, price_monthly, price_yearly, setup_fee,
                             badge, cta_label, fine_print, is_featured, is_active, is_visible, sort_order,
                             trial_days, trial_price, includes)
select p.id, 'all-tools', 'All tools',
       'Bulk create, Autopublish, Auto comment and Lingo Feeder together',
       'Every Feeder tool in one plan: create your ads in bulk, launch them on your ad accounts, answer every comment, and let Lingo Feeder sell on WhatsApp. LKR 14,100 a month separately.',
       10900, 109000, 0,
       '14 days for LKR 2,900', 'Start the 14-day trial',
       'Start with 14 days of every tool for LKR 2,900. Continue and the LKR 2,900 comes off your first month (LKR 8,000), then LKR 10,900 a month. During the trial: 2,000 Lingo Feeder AI replies and 500 Auto comment AI answers.',
       true, true, true, 0,
       14, 2900, array['bulk-import-v2', 'autopublish', 'auto-comment', 'lingo-feeder']
  from public.products p
 where p.slug = 'feeder'
on conflict (product_id, slug) do update
   set name = excluded.name, tagline = excluded.tagline, description = excluded.description,
       price_monthly = excluded.price_monthly, price_yearly = excluded.price_yearly, setup_fee = 0,
       badge = excluded.badge, cta_label = excluded.cta_label, fine_print = excluded.fine_print,
       is_featured = true, is_active = true, is_visible = true, sort_order = 0,
       trial_days = excluded.trial_days, trial_price = excluded.trial_price, includes = excluded.includes, updated_at = now();

update public.packages k set is_featured = false, updated_at = now()
  from public.products p
 where p.id = k.product_id and p.slug = 'feeder' and k.slug <> 'all-tools' and k.is_featured;

delete from public.package_features
 where package_id = (select k.id from public.packages k join public.products p on p.id = k.product_id where p.slug = 'feeder' and k.slug = 'all-tools');
insert into public.package_features (package_id, label, sort_order)
select k.id, f.label, f.n
  from public.packages k
  join public.products p on p.id = k.product_id and p.slug = 'feeder'
  cross join (values
    (1, 'Bulk create v2: every product''s ads from one sheet'),
    (2, 'Autopublish: launch on several ad accounts at once'),
    (3, 'Auto comment: answers every comment, 1,200 AI answers a month'),
    (4, 'Lingo Feeder: sells on WhatsApp day and night'),
    (5, 'One product list, one business, one set of connections'),
    (6, 'LKR 3,200 a month less than buying them one by one')
  ) as f(n, label)
 where k.slug = 'all-tools';

-- Status names fit free and paid trials.
update public.order_statuses
   set label = 'Trial', description = 'Your trial is running. Open your panel and use everything; you pay for the plan when it ends.'
 where key = 'trial';
update public.order_statuses
   set label = 'Trial ended', description = 'Your trial has ended. Pay from here to keep using it; your setup is kept.'
 where key = 'trial_ended';

-- A paid trial starts from these (by the payment, or by an admin with a confirmed payment).
insert into public.order_status_transitions
  (from_status, to_status, action_label, min_roles, requires_confirmed_payment, requires_reason, notify_customer_default, customer_note_template, sort_order)
select v.f, 'trial', 'Start the trial (paid)', array['admin', 'owner'], true, false, true, null, 5
  from (values ('submitted'), ('reviewing'), ('awaiting_payment')) as v(f)
 where exists (select 1 from public.order_statuses where key = v.f)
on conflict (from_status, to_status) do nothing;

-- ---------------------------------------------------------------------
-- New request: a free trial starts now; a paid trial waits for its fee.
-- ---------------------------------------------------------------------
create or replace function public.prepare_order_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days int;
  v_fee numeric;
  v_keys text[];
begin
  if public.is_privileged() or new.status not in ('submitted', 'awaiting_payment') then
    return new;
  end if;
  select trial_days, trial_price into v_days, v_fee from public.packages where id = new.package_id;
  if coalesce(v_days, 0) <= 0 then return new; end if;
  v_keys := public._phone_keys(new.answers, new.user_id);
  -- One trial per customer and per phone number for this product (a paid one that is still unpaid counts too).
  if exists (
    select 1 from public.orders o
     where o.product_id = new.product_id and (o.trial_ends_at is not null or (o.trial_fee > 0 and o.status not in ('cancelled', 'rejected')))
       and (o.user_id = new.user_id or (cardinality(v_keys) > 0 and o.trial_phone_keys && v_keys))
  ) then
    return new;
  end if;
  new.trial_phone_keys := v_keys;
  if coalesce(v_fee, 0) > 0 then
    new.trial_fee := v_fee;
    new.status := 'awaiting_payment';
    new.status_note := 'Pay ' || coalesce(new.currency, 'LKR') || ' ' || to_char(v_fee, 'FM999,999,990')
      || ' to start your ' || v_days || '-day trial. It comes off your first month if you continue.';
    return new;
  end if;
  new.status := 'trial';
  new.starts_at := now();
  new.trial_ends_at := now() + make_interval(days => v_days);
  new.status_note := 'Free trial until ' || to_char(new.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon YYYY');
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Payments: the trial fee starts the trial; later payments as before.
-- ---------------------------------------------------------------------
create or replace function public.apply_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_auto boolean;
  v_panel text;
  v_days int;
  v_end timestamptz;
begin
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    select * into v_order from public.orders where id = new.order_id;
    -- The trial fee pays for the trial, not for a month.
    if new.kind = 'subscription' and new.period_end is not null
       and not (v_order.trial_fee > 0 and v_order.trial_ends_at is null) then
      update public.orders
         set renews_at = greatest(coalesce(renews_at, new.period_end), new.period_end)
       where id = new.order_id;
    end if;
    perform public._notify_customer(
      'payment.confirmed', new.order_id, new.user_id,
      'Payment received for ' || v_order.ref,
      'Thank you. We received ' || coalesce(new.currency, '') || ' ' || to_char(new.amount, 'FM999,999,990.00')
        || ' for ' || v_order.ref || '. Receipt ' || new.receipt_number || '.',
      jsonb_build_object('ref', v_order.ref, 'receipt_number', new.receipt_number, 'payment_id', new.id)
    );
    -- A paid trial: its fee starts the trial, and comes off the first month.
    if new.kind in ('setup_fee', 'subscription') and v_order.trial_fee > 0 and v_order.trial_ends_at is null
       and v_order.status in ('submitted', 'reviewing', 'awaiting_payment') then
      select greatest(trial_days, 1) into v_days from public.packages where id = v_order.package_id;
      v_end := now() + make_interval(days => coalesce(v_days, 14));
      update public.orders
         set starts_at = now(), trial_ends_at = v_end, trial_reminders = 0, renews_at = null, setup_fee = -trial_fee
       where id = v_order.id;
      perform public._change_order_status(
        v_order.id, 'trial',
        'Your trial is running until ' || to_char(v_end at time zone 'Asia/Colombo', 'FMDD Mon YYYY')
          || '. Open your panel and use every tool. If you continue, the '
          || coalesce(v_order.currency, 'LKR') || ' ' || to_char(v_order.trial_fee, 'FM999,999,990') || ' comes off your first month.',
        null, true, null, 'payment');
    -- A trial (running or ended) that is paid: the plan is active; the paid month starts when the trial ends.
    elsif new.kind in ('setup_fee', 'subscription') and v_order.status in ('trial', 'trial_ended') then
      update public.orders
         set starts_at = greatest(now(), coalesce(trial_ends_at, now())),
             renews_at = case when new.kind = 'subscription' and new.period_end is not null then renews_at else null end
       where id = v_order.id;
      begin
        perform public._order_move(v_order.id, 'active', 'Thank you. Your plan is active; keep using your panel as before.', true);
      exception when others then
        -- Setup fields still missing for "Active": the team finishes the setup (the payment is never refused).
        perform public._order_move(v_order.id, 'setting_up', 'Payment received, thank you. We are finishing your setup.', true);
      end;
    -- The first payment starts the service: setting up, and live for self-serve products.
    elsif new.kind in ('setup_fee', 'subscription') and v_order.status in ('submitted', 'reviewing', 'awaiting_payment') then
      if v_order.status in ('submitted', 'reviewing') then
        perform public._order_move(v_order.id, 'awaiting_payment', null, false);
      end if;
      perform public._order_move(v_order.id, 'setting_up', 'Payment received, thank you. We have started setting things up.', true);
      select auto_activate, panel_url into v_auto, v_panel from public.products where id = v_order.product_id;
      if coalesce(v_auto, false) then
        perform public._order_move(v_order.id, 'active',
          'You are live. ' || coalesce('Open ' || nullif(v_panel, '') || ' and sign in with this email to finish your setup (it takes a few minutes).', 'Open your panel to get started.'),
          true);
      end if;
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'failed' and old.status = 'pending' and new.method = 'bank_transfer' then
    select * into v_order from public.orders where id = new.order_id;
    perform public._notify_customer(
      'payment.rejected', new.order_id, new.user_id,
      'We couldn''t confirm your payment for ' || v_order.ref,
      'We couldn''t confirm the payment slip you sent for ' || v_order.ref || '.'
        || coalesce(' ' || nullif(trim(new.review_note), ''), '')
        || ' Please upload the correct slip from your Retexia account, or message us.',
      jsonb_build_object('ref', v_order.ref, 'payment_id', new.id)
    );
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Trial reminders and end: "free" only for free trials; the first month
-- shows the trial fee taken off.
-- ---------------------------------------------------------------------
create or replace function public.run_trials() returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
  v_reminded int := 0;
  v_ended int := 0;
  v_first text;
  v_then text;
  v_kind text;
begin
  for o in
    select x.*, p.name as product_name
      from public.orders x join public.products p on p.id = x.product_id
     where x.status = 'trial' and x.trial_ends_at is not null
     order by x.trial_ends_at
     for update of x skip locked
  loop
    v_kind := case when o.trial_fee > 0 then 'trial' else 'free trial' end;
    v_first := coalesce(o.currency, 'LKR') || ' ' || to_char(coalesce(o.price_amount, 0) + coalesce(o.setup_fee, 0), 'FM999,999,990');
    v_then := case when coalesce(o.setup_fee, 0) < 0
      then v_first || ' for the first month (your trial fee is taken off), then ' || coalesce(o.currency, 'LKR') || ' '
           || to_char(coalesce(o.price_amount, 0), 'FM999,999,990') || case when o.billing_cycle = 'yearly' then ' a year' else ' a month' end
      else v_first || case when o.billing_cycle = 'yearly' then ' a year' else ' a month' end end;
    if o.trial_ends_at <= now() then
      perform public._change_order_status(
        o.id, 'trial_ended',
        'Your ' || v_kind || ' has ended. Pay ' || v_first || ' from your Retexia account (' || o.ref || ') to keep using ' || coalesce(o.product_name, 'it') || '. Your setup is kept.',
        null, true, null, 'system');
      v_ended := v_ended + 1;
    elsif o.trial_ends_at <= now() + interval '1 day' and o.trial_reminders < 2 then
      perform public._notify_customer('order.trial_ending', o.id, o.user_id,
        'Your ' || v_kind || ' ends tomorrow',
        'Your ' || coalesce(o.product_name, 'Retexia') || ' ' || v_kind || ' (' || o.ref || ') ends on '
          || to_char(o.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon, FMHH12:MI AM') || '. To keep using it, pay ' || v_first
          || ' from your Retexia account when it ends. Your products and settings are kept.',
        jsonb_build_object('ref', o.ref, 'trial_ends_at', o.trial_ends_at));
      update public.orders set trial_reminders = 2 where id = o.id;
      v_reminded := v_reminded + 1;
    elsif o.trial_ends_at <= now() + interval '4 days' and o.trial_reminders < 1 then
      perform public._notify_customer('order.trial_ending', o.id, o.user_id,
        '4 days left in your ' || v_kind,
        'Your ' || coalesce(o.product_name, 'Retexia') || ' ' || v_kind || ' (' || o.ref || ') ends on '
          || to_char(o.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon YYYY') || '. After that it is ' || v_then
          || '; you pay from your Retexia account. Your products and settings are kept.',
        jsonb_build_object('ref', o.ref, 'trial_ends_at', o.trial_ends_at));
      update public.orders set trial_reminders = 1 where id = o.id;
      v_reminded := v_reminded + 1;
    end if;
  end loop;
  return jsonb_build_object('reminded', v_reminded, 'ended', v_ended);
end;
$$;
revoke execute on function public.run_trials() from public, anon, authenticated;
grant execute on function public.run_trials() to service_role;

-- ---------------------------------------------------------------------
-- Which plan a seller has for one Feeder tool (for jobs without a session).
-- ---------------------------------------------------------------------
create or replace function feeder.tool_plan(p_user uuid, p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when bool_or(o.status in ('setting_up', 'active', 'paused')) then 'paid'
    when bool_or(o.status = 'trial' and o.trial_ends_at > now()) then 'trial'
    when bool_or(k.is_active and k.price_monthly = 0 and coalesce(k.price_yearly, 0) = 0 and k.setup_fee = 0) then 'paid'
  end
    from public.packages k
    join public.products p on p.id = k.product_id and p.slug = 'feeder'
    left join public.orders o on o.package_id = k.id and o.user_id = p_user
   where k.slug = p_slug or p_slug = any (k.includes);
$$;
revoke execute on function feeder.tool_plan(uuid, text) from public, anon, authenticated;
grant execute on function feeder.tool_plan(uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- Lingo Feeder: a smaller AI allowance during a trial.
-- ---------------------------------------------------------------------
update lingo_feeder.settings
   set value = value || jsonb_build_object('trial_usd', 1.5, 'trial_cheap_until', 1.34)
 where key = 'allowance' and not (value ? 'trial_usd');

create or replace function lingo_feeder.budget(p_user uuid) returns jsonb
language sql stable security definer set search_path = lingo_feeder, public as $$
  with t as (select feeder.tool_plan(p_user, 'lingo-feeder') = 'trial' as trial),
       lim as (select case when t.trial then coalesce((lingo_feeder.setting('allowance')->>'trial_usd')::numeric, 1.5)
                           else coalesce(s.ai_budget_usd, (lingo_feeder.setting('allowance')->>'usd')::numeric, 10) end as usd,
                      case when t.trial then coalesce((lingo_feeder.setting('allowance')->>'trial_cheap_until')::numeric, 1.34)
                           else coalesce((lingo_feeder.setting('allowance')->>'cheap_until')::numeric, 2) end as x
                 from lingo_feeder.sellers s, t where s.user_id = p_user),
       u as (select coalesce(sum(cost_usd), 0) as used from lingo_feeder.ai_usage
              where user_id = p_user and created_at >= (date_trunc('month', now() at time zone 'Asia/Colombo') at time zone 'Asia/Colombo'))
  select jsonb_build_object('used', round(u.used, 4), 'limit', lim.usd,
           'mode', case when u.used >= lim.usd * lim.x then 'off' when u.used >= lim.usd then 'cheap' else 'full' end)
    from lim, u;
$$;

-- ---------------------------------------------------------------------
-- Bank slip: a paid trial's slip is for the trial fee.
-- ---------------------------------------------------------------------
create or replace function public.customer_submit_payment_proof(
  p_order_id uuid,
  p_proof_path text,
  p_reference text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_id uuid;
  v_trial boolean;
begin
  select * into v_order from public.orders where id = p_order_id and user_id = (select auth.uid());
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  if v_order.status not in ('awaiting_payment', 'trial_ended') then
    raise exception 'This request is not waiting for a payment' using errcode = 'P0001';
  end if;
  if p_proof_path is null or p_proof_path not like (auth.uid()::text || '/' || p_order_id::text || '/%') then
    raise exception 'Upload the proof first' using errcode = '22023';
  end if;
  v_trial := v_order.trial_fee > 0 and v_order.trial_ends_at is null;
  insert into public.payments (order_id, user_id, kind, amount, currency, method, reference, status, proof_path, note, recorded_by)
  values (
    p_order_id, v_order.user_id, 'setup_fee',
    case when v_trial then v_order.trial_fee else coalesce(v_order.setup_fee, 0) + coalesce(v_order.price_amount, 0) end,
    v_order.currency, 'bank_transfer', left(nullif(trim(coalesce(p_reference, '')), ''), 200), 'pending', p_proof_path,
    coalesce(left(nullif(trim(coalesce(p_note, '')), ''), 1000),
             case when v_trial then 'Trial fee (proof uploaded by the customer)'
                  when v_order.status = 'trial_ended' then 'First month after the trial (proof uploaded by the customer)'
                  else 'Setup fee and first period (proof uploaded by the customer)' end),
    null
  )
  returning id into v_id;
  perform public._notify_staff(
    'payment.proof_uploaded', 'Payment proof for ' || v_order.ref,
    'The customer uploaded a payment proof for ' || v_order.ref || '.', p_order_id,
    jsonb_build_object('ref', v_order.ref, 'payment_id', v_id)
  );
  return v_id;
end;
$$;
