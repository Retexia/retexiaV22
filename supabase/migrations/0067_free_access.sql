-- =====================================================================
-- 0067 — Free access for chosen people (friends, partners, testers)
--
-- Admin → Customers → a customer → "Free access": pick packages (for example
-- Feeder All tools, MetaFlow All tools) and the customer gets them free, with
-- no end date and nothing to pay. Each one is an ordinary order with
-- source 'gift', status active, price 0 and no renewal date, so every panel
-- opens it exactly like a paid plan. To take it back, cancel that request.
--
-- A trial of the same package is turned into the free access (no second order
-- and no "trial ended" message later). Safe to run again.
-- =====================================================================

alter table public.orders drop constraint if exists orders_source_check;
alter table public.orders
  add constraint orders_source_check check (source in ('website', 'admin', 'whatsapp', 'referral', 'gift'));

-- ---------------------------------------------------------------------
-- The customer's message for a new free access (same as 0029 otherwise).
-- ---------------------------------------------------------------------
create or replace function public.notify_order_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
begin
  select * into v_product from public.products where id = new.product_id;
  if new.source = 'gift' then
    perform public._notify_customer(
      'order.created', new.id, new.user_id,
      'You have free access to ' || coalesce(v_product.name, 'Retexia'),
      'Retexia gave you free access to ' || coalesce(new.package_name, v_product.name, 'this product') || ' (' || new.ref || '). There is nothing to pay. '
        || coalesce('Open ' || nullif(v_product.panel_url, '') || ' and sign in with this email to get started.', 'Open your panel from your Retexia account to get started.'),
      jsonb_build_object('ref', new.ref, 'status', new.status)
    );
    return null;
  end if;
  perform public._notify_customer(
    'order.created', new.id, new.user_id,
    case when new.status = 'trial' then 'Your free trial of ' || coalesce(v_product.name, 'Retexia') || ' has started'
         else 'We received your request ' || new.ref end,
    case
      when new.status = 'trial' then
        'Welcome! Your free trial (' || new.ref || ') is running until '
          || to_char(new.trial_ends_at at time zone 'Asia/Colombo', 'FMDD Mon YYYY') || '. Nothing to pay until then. '
          || coalesce('Open ' || nullif(v_product.panel_url, '') || ' and sign in with this email to get started.', 'Open your panel from your Retexia account to get started.')
      when new.status = 'awaiting_payment' then
        'Thank you. Your ' || coalesce(v_product.name, '') || ' request (' || new.ref || ') is saved. Pay from your account to start; we begin as soon as the payment goes through.'
      else
        'Thank you. We received your ' || coalesce(v_product.name, '') || ' request (' || new.ref || ') and will review it within one working day.'
    end,
    jsonb_build_object('ref', new.ref, 'status', new.status, 'trial_ends_at', new.trial_ends_at)
  );
  perform public._notify_staff(
    'order.created',
    case when new.status = 'trial' then 'New free trial ' || new.ref else 'New request ' || new.ref end,
    'A new ' || coalesce(v_product.name, '') || ' request (' || new.ref || ', ' || coalesce(new.package_name, '') || ') was submitted'
      || case when new.status = 'trial' then ' and started its free trial.' when new.status = 'awaiting_payment' then ' and is waiting for payment.' else '.' end,
    new.id,
    jsonb_build_object('ref', new.ref, 'source', new.source)
  );
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- Give free access to packages. Admins and owners only.
-- Returns { given: [{ref, package}], skipped: [{package, reason}] }.
-- ---------------------------------------------------------------------
create or replace function public.admin_give_free_access(p_user_id uuid, p_package_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pkg record;
  v_order public.orders%rowtype;
  v_ref text;
  v_given jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
begin
  if not public.has_role(array['admin', 'owner']) then
    raise exception 'Only admins and owners can give free access' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;
  if coalesce(cardinality(p_package_ids), 0) = 0 or cardinality(p_package_ids) > 20 then
    raise exception 'Choose between 1 and 20 packages' using errcode = '22023';
  end if;

  for v_pkg in
    select k.id, k.product_id, k.name, pr.name as product_name
      from public.packages k join public.products pr on pr.id = k.product_id
     where k.id = any (p_package_ids)
     order by pr.sort_order, k.sort_order
  loop
    -- Already open (paid, set up, paused or already free): nothing to do.
    if exists (
      select 1 from public.orders o
       where o.user_id = p_user_id and o.package_id = v_pkg.id and o.status in ('setting_up', 'active', 'paused')
    ) then
      v_skipped := v_skipped || jsonb_build_object('package', v_pkg.product_name || ' · ' || v_pkg.name, 'reason', 'already has it');
      continue;
    end if;

    -- On a trial of it: the trial becomes the free access.
    select * into v_order from public.orders o
     where o.user_id = p_user_id and o.package_id = v_pkg.id and o.status = 'trial'
     order by o.created_at desc limit 1;
    if found then
      update public.orders
         set status = 'active', source = 'gift', price_amount = 0, setup_fee = 0, trial_fee = 0,
             trial_ends_at = null, renews_at = null, cancel_at = null, starts_at = coalesce(starts_at, now()),
             status_note = 'Free access from Retexia', assigned_to = auth.uid()
       where id = v_order.id;
      v_given := v_given || jsonb_build_object('ref', v_order.ref, 'package', v_pkg.product_name || ' · ' || v_pkg.name);
      continue;
    end if;

    insert into public.orders (user_id, product_id, package_id, billing_cycle, source, status, status_note,
                               price_amount, setup_fee, starts_at, renews_at, assigned_to)
    values (p_user_id, v_pkg.product_id, v_pkg.id, 'monthly', 'gift', 'active', 'Free access from Retexia',
            0, 0, now(), null, auth.uid())
    returning ref into v_ref;
    v_given := v_given || jsonb_build_object('ref', v_ref, 'package', v_pkg.product_name || ' · ' || v_pkg.name);
  end loop;

  if jsonb_array_length(v_given) = 0 and jsonb_array_length(v_skipped) = 0 then
    raise exception 'Those packages were not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('given', v_given, 'skipped', v_skipped);
end;
$$;

revoke all on function public.admin_give_free_access(uuid, uuid[]) from public, anon;
grant execute on function public.admin_give_free_access(uuid, uuid[]) to authenticated;
comment on function public.admin_give_free_access(uuid, uuid[]) is
  'Admin: give a customer free access to packages (orders with source gift, active, price 0, no renewal). Cancel the request to take it back.';
