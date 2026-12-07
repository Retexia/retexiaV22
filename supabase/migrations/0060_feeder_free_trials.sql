-- =====================================================================
-- 0060: Feeder for now: every package free for 14 days, no payment step.
--
--   * All tools also lists Scale (0057 already opens it): name, text and
--     features. Still LKR 10,900 a month (LKR 18,000 separately).
--   * Every Feeder package (All tools, Bulk create v2, Autopublish, Auto
--     comment, Lingo Feeder, Scale) starts with a free 14-day trial
--     (trial_price 0: the trial starts as soon as the request is sent).
--   * One trial per customer (and phone number) per package, so a seller who
--     tried Bulk create can still try Scale. Was: one per product.
--   * No payment step for Feeder for now: products.pay_online (0010/0020,
--     admin → Products → "Customers pay right after the form") is turned off.
--     Requests and trials start without paying, there is no "Pay now", and
--     when a trial ends the team messages the customer about continuing
--     (once the team approves a request for payment, the customer can pay on
--     its page as before). Turn the switch back on to bring the step back.
--   * Trial messages (run_trials) follow pay_online.
-- Safe to run again. Run after 0059.
-- =====================================================================

update public.products set pay_online = false, updated_at = now() where slug = 'feeder' and pay_online;

-- ---------------------------------------------------------------------
-- Every Feeder package: free for 14 days.
-- ---------------------------------------------------------------------
update public.packages k
   set trial_days = 14, trial_price = 0,
       badge = '14 days free',
       cta_label = 'Start the 14-day free trial',
       updated_at = now()
  from public.products p
 where p.id = k.product_id and p.slug = 'feeder' and k.is_active and k.is_visible;

-- All tools: Scale is part of it.
update public.packages k
   set tagline = 'Bulk create, Autopublish, Auto comment, Lingo Feeder and Scale together',
       description = 'Every Feeder tool in one plan: create your ads in bulk, launch them on your ad accounts, answer every comment, let Lingo Feeder sell on WhatsApp, and let Scale move your budget to the ads that bring cheap leads. LKR 18,000 a month separately.',
       fine_print = 'Free for 14 days, no payment now. Then LKR 10,900 a month. During the trial: 2,000 Lingo Feeder AI replies and 500 Auto comment AI answers.',
       includes = array['bulk-import-v2', 'autopublish', 'auto-comment', 'lingo-feeder', 'scale'],
       updated_at = now()
  from public.products p
 where p.id = k.product_id and p.slug = 'feeder' and k.slug = 'all-tools';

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
    (5, 'Scale: more budget for winning ads, losers paused, best hours'),
    (6, 'One product list, one business, one set of connections'),
    (7, 'LKR 7,100 a month less than buying them one by one')
  ) as f(n, label)
 where k.slug = 'all-tools';

-- The trial fine print on the single tools (Auto comment keeps its AI note).
update public.packages k
   set fine_print = 'Free for 14 days, no payment now. Then LKR ' || to_char(k.price_monthly, 'FM999,999,990') || ' a month.'
                    || case when k.slug = 'auto-comment' then ' Auto comment includes 1,200 AI answers a month; after that your backup replies answer until the 1st.' else '' end,
       updated_at = now()
  from public.products p
 where p.id = k.product_id and p.slug = 'feeder' and k.slug <> 'all-tools' and k.is_active and k.is_visible;

-- ---------------------------------------------------------------------
-- New request: one trial per customer (and phone number) per package.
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
  -- One trial per customer and per phone number for this package (a paid one that is still unpaid counts too).
  if exists (
    select 1 from public.orders o
     where o.package_id = new.package_id and (o.trial_ends_at is not null or (o.trial_fee > 0 and o.status not in ('cancelled', 'rejected')))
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
-- Trial reminders and end: without online payment, the team gets in touch.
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
    select x.*, p.name as product_name, p.pay_online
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
        case when o.pay_online
          then 'Your ' || v_kind || ' has ended. Pay ' || v_first || ' from your Retexia account (' || o.ref || ') to keep using ' || coalesce(o.product_name, 'it') || '. Your setup is kept.'
          else 'Your ' || v_kind || ' has ended. We will message you about continuing ' || coalesce(o.product_name, 'it') || ' (' || o.ref || '). Your setup is kept.' end,
        null, true, null, 'system');
      v_ended := v_ended + 1;
    elsif o.trial_ends_at <= now() + interval '1 day' and o.trial_reminders < 2 then
      perform public._notify_customer('order.trial_ending', o.id, o.user_id,
        'Your ' || v_kind || ' ends tomorrow',
        'Your ' || coalesce(o.product_name, 'Retexia') || ' ' || v_kind || ' (' || o.ref || ') ends on '
          || to_char(o.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon, FMHH12:MI AM') || '. '
          || case when o.pay_online
               then 'To keep using it, pay ' || v_first || ' from your Retexia account when it ends.'
               else 'To keep using it (' || v_then || '), reply to us or wait for our message.' end
          || ' Your products and settings are kept.',
        jsonb_build_object('ref', o.ref, 'trial_ends_at', o.trial_ends_at));
      update public.orders set trial_reminders = 2 where id = o.id;
      v_reminded := v_reminded + 1;
    elsif o.trial_ends_at <= now() + interval '4 days' and o.trial_reminders < 1 then
      perform public._notify_customer('order.trial_ending', o.id, o.user_id,
        '4 days left in your ' || v_kind,
        'Your ' || coalesce(o.product_name, 'Retexia') || ' ' || v_kind || ' (' || o.ref || ') ends on '
          || to_char(o.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon YYYY') || '. After that it is ' || v_then
          || case when o.pay_online then '; you pay from your Retexia account.' else '; we will message you about continuing.' end
          || ' Your products and settings are kept.',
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
