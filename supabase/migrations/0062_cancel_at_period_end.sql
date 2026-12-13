-- =====================================================================
-- 0062: Cancelling keeps the service until the end of the paid period.
--
--   * orders.cancel_at: the customer cancelled, and the request closes by
--     itself at this moment (the end of the period they paid for). Until
--     then it stays as it is, so the panel stays open.
--   * customer_cancelled_subscription: sets cancel_at instead of closing the
--     request at once. Works for bank transfer plans too (nothing to stop
--     at PayHere). With nothing paid ahead it closes at once, as before.
--   * A cancellation that comes from PayHere does the same.
--   * run_cancellations(), every hour: closes the requests whose paid
--     period is over. Only requests with cancel_at are ever touched.
--
-- Changes no existing request. Works with the website as it was before, so
-- run it before the new website goes live. Safe to run again. Run after 0061.
-- =====================================================================

alter table public.orders add column if not exists cancel_at timestamptz;
comment on column public.orders.cancel_at is 'The customer cancelled: the request closes by itself at this time (the end of the period they paid for). Empty = not cancelled.';
grant select (cancel_at) on public.orders to authenticated;
create index if not exists orders_cancel_at_idx on public.orders (cancel_at) where cancel_at is not null;

-- The end of the period already paid for: the renewal date, or what the
-- confirmed payments cover when that is later or missing.
create or replace function public._order_paid_until(p_order_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    o.renews_at,
    (select max(coalesce(
              p.period_end,
              greatest(p.paid_at, o.starts_at) + case when o.billing_cycle = 'yearly' then interval '1 year' else interval '1 month' end))
       from public.payments p
      where p.order_id = o.id and p.status = 'confirmed' and p.kind in ('setup_fee', 'subscription')
        -- The fee of a paid trial pays for the trial, not for a month.
        and not (o.trial_fee > 0 and p.amount = o.trial_fee and o.trial_ends_at is not null)))
    from public.orders o
   where o.id = p_order_id;
$$;

-- Cancel at the end of the paid period, or now when nothing is paid ahead.
-- Returns {"cancel_at": ..., "closed": true|false}.
create or replace function public._order_cancel(p_order_id uuid, p_by uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_until timestamptz;
  v_date text;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  -- Already cancelled or already closed: nothing to do.
  if v_order.cancel_at is not null or v_order.status in ('cancelled', 'rejected') then
    return jsonb_build_object('cancel_at', v_order.cancel_at, 'closed', v_order.status = 'cancelled');
  end if;

  v_until := case when v_order.status in ('setting_up', 'active', 'paused') then public._order_paid_until(p_order_id) end;
  if v_until is null or v_until <= now() then
    return jsonb_build_object(
      'cancel_at', null,
      'closed', public._order_move(p_order_id, 'cancelled', 'Your plan is cancelled. Thank you for using Retexia.', true));
  end if;

  v_date := to_char(v_until at time zone 'Asia/Colombo', 'FMDD Mon YYYY');
  update public.orders set cancel_at = v_until where id = p_order_id;
  insert into public.order_events (order_id, from_status, to_status, note, created_by)
  values (p_order_id, v_order.status, v_order.status, 'Plan cancelled. It keeps working until ' || v_date || ', the end of the period you paid for.', p_by);
  perform public._notify_customer(
    'order.cancel_scheduled', p_order_id, v_order.user_id,
    'Your plan is cancelled: ' || v_order.ref,
    'Your plan (' || v_order.ref || ') is cancelled and will not renew. You can keep using it until ' || v_date || ', the end of the period you paid for.',
    jsonb_build_object('ref', v_order.ref, 'cancel_at', v_until));
  perform public._notify_staff(
    'order.cancel_scheduled', 'Cancelled, ends ' || v_date || ': ' || v_order.ref,
    'The customer cancelled ' || v_order.ref || '. It stays open until ' || v_date || ' and then closes by itself.',
    p_order_id, jsonb_build_object('ref', v_order.ref, 'cancel_at', v_until));
  return jsonb_build_object('cancel_at', v_until, 'closed', false);
end;
$$;

-- "Cancel plan" in the customer's account (the website stops the PayHere subscription first, if there is one).
create or replace function public.customer_cancelled_subscription(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.orders
     where id = p_order_id and user_id = auth.uid() and status in ('setting_up', 'active', 'paused')
  ) then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  perform public._order_cancel(p_order_id, auth.uid());
end;
$$;

-- PayHere: subscription cancelled or a renewal that failed (0020, with "cancelled" changed).
create or replace function public.svc_gateway_subscription(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_status text := p ->> 'status';
  v_next timestamptz := nullif(p ->> 'next_billed_at', '')::timestamptz;
  v_moved boolean := false;
begin
  select * into v_order from public.orders where id = nullif(p ->> 'order_id', '')::uuid for update;
  if not found then
    return jsonb_build_object('found', false);
  end if;

  if v_status = 'canceled' then
    v_moved := coalesce((public._order_cancel(v_order.id, null) ->> 'closed')::boolean, false);
    return jsonb_build_object('found', true, 'order_id', v_order.id, 'moved', v_moved);
  end if;

  update public.orders set renews_at = coalesce(v_next, renews_at) where id = v_order.id;
  if v_status = 'past_due' and coalesce(p ->> 'previous_status', '') <> 'past_due' then
    perform public._notify_customer(
      'payment.past_due', v_order.id, v_order.user_id,
      'Payment problem for ' || v_order.ref,
      'We couldn''t take your latest card payment for ' || v_order.ref || '. Please check your card, or pay by bank transfer from your Retexia account, so your service keeps running.',
      jsonb_build_object('ref', v_order.ref)
    );
    perform public._notify_staff(
      'payment.past_due', 'Payment failed: ' || v_order.ref,
      'The card renewal for ' || v_order.ref || ' failed. PayHere retries automatically.',
      v_order.id, jsonb_build_object('ref', v_order.ref)
    );
  end if;
  return jsonb_build_object('found', true, 'order_id', v_order.id, 'moved', v_moved);
end;
$$;

-- Every hour: close what has reached the end of its paid period.
create or replace function public.run_cancellations()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  o record;
  v_closed int := 0;
begin
  for o in
    select id from public.orders
     where cancel_at is not null and cancel_at <= now() and status in ('setting_up', 'active', 'paused')
     order by cancel_at
     for update skip locked
  loop
    if public._order_move(o.id, 'cancelled', 'Your plan has ended, as you asked. Thank you for using Retexia.', true) then
      v_closed := v_closed + 1;
    end if;
  end loop;
  return v_closed;
end;
$$;

revoke all on function public._order_paid_until(uuid) from public, anon, authenticated;
revoke all on function public._order_cancel(uuid, uuid) from public, anon, authenticated;
revoke all on function public.run_cancellations() from public, anon, authenticated;
revoke all on function public.svc_gateway_subscription(jsonb) from public, anon, authenticated;
grant execute on function public.svc_gateway_subscription(jsonb) to service_role;
grant execute on function public.run_cancellations() to service_role;
revoke all on function public.customer_cancelled_subscription(uuid) from public, anon;
grant execute on function public.customer_cancelled_subscription(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('retexia-cancellations', '12 * * * *', 'select public.run_cancellations();');
  end if;
end $$;
