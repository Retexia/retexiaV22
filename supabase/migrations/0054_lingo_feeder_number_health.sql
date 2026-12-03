-- =====================================================================
-- 0054: Lingo Feeder catches a WhatsApp ban and stops at once.
--   On 2026-11-29 Meta disabled a seller's WhatsApp Business account. Every
--   send after that failed with "131031 Business account has been locked",
--   but the number still showed "connected": follow-ups kept trying every
--   15 minutes and the 6-hourly check (which never asked Meta about bans)
--   said everything was fine for 4 days.
--   Now three signals mark the number blocked:
--     1. a send fails with an account-level error (131031, 368, 130497),
--     2. the health check sees health_status BLOCKED or a BANNED /
--        DISCONNECTED / DELETED number (n8n asks for status,health_status),
--     3. (2) also catches LIMITED (spam limit, declined display name) as a
--        warning: Lingo still answers customers but sends no follow-ups.
--   A blocked number: status "problem" (red banner + phone notification to
--   the seller, an event in admin), no AI replies, no follow-ups. The check
--   keeps running; when Meta reinstates the account it turns back on.
-- Safe to run again. Run after 0053.
-- =====================================================================

alter table lingo_feeder.numbers add column if not exists can_send text;
alter table lingo_feeder.numbers drop constraint if exists numbers_can_send_check;
alter table lingo_feeder.numbers add constraint numbers_can_send_check check (can_send is null or can_send in ('AVAILABLE', 'LIMITED', 'BLOCKED'));
alter table lingo_feeder.numbers add column if not exists blocked_at timestamptz;
alter table lingo_feeder.numbers add column if not exists warning text check (warning is null or char_length(warning) <= 400);
comment on column lingo_feeder.numbers.can_send is 'Meta''s health_status.can_send_message from the last check (or BLOCKED after an account-level send error). Null = not checked yet.';
comment on column lingo_feeder.numbers.blocked_at is 'When WhatsApp blocked / disabled this number or its business. Lingo sends nothing while it is set; the health check clears it when Meta says AVAILABLE again.';
comment on column lingo_feeder.numbers.warning is 'A LIMITED state worth telling the seller (spam limit, display name not approved). Lingo still answers but sends no follow-ups.';
grant select (can_send, blocked_at, warning) on lingo_feeder.numbers to authenticated;

-- ---------------------------------------------------------------------
-- What a WhatsApp send error means for the whole number (null = only this message failed).
-- ---------------------------------------------------------------------
create or replace function lingo_feeder.send_error_kind(p_error text) returns text
language sql immutable set search_path = '' as $$
  select case
    when coalesce(p_error, '') ~ '(^|\D)(131031|368)(\D|$)'
      or coalesce(p_error, '') ~* 'business account (has been )?(locked|disabled)|account has been (restricted|disabled)' then 'blocked'
    when coalesce(p_error, '') ~ '(^|\D)130497(\D|$)' then 'blocked'
    when coalesce(p_error, '') ~ '(^|\D)131048(\D|$)' then 'limited'
  end;
$$;

-- Mark a seller's number blocked (first time only: one banner, one notification, one admin event).
create or replace function lingo_feeder.mark_blocked(p_user uuid, p_why text, p_source text) returns boolean
language plpgsql security definer set search_path = lingo_feeder, public as $$
begin
  update lingo_feeder.numbers set
    status = case when status = 'disabled' then status else 'problem' end,
    can_send = 'BLOCKED', blocked_at = now(),
    problem = left('WhatsApp has blocked this number (' || coalesce(nullif(btrim(p_why), ''), 'account disabled') || '). '
                   || 'Lingo has stopped. Pause your click-to-WhatsApp ads to it and open Business Support Home in Meta to see why and request a review.', 300)
   where user_id = p_user and blocked_at is null;
  if found then
    insert into lingo_feeder.events (user_id, type, detail)
    values (p_user, 'number_problem', jsonb_build_object('blocked', true, 'source', p_source, 'error', left(p_why, 300)));
  end if;
  return found;
end $$;

-- Spam limit and similar: Lingo keeps answering customers, but no follow-ups until the next good check.
create or replace function lingo_feeder.mark_limited(p_user uuid, p_why text, p_source text) returns boolean
language plpgsql security definer set search_path = lingo_feeder, public as $$
begin
  update lingo_feeder.numbers set
    can_send = 'LIMITED',
    warning = left('WhatsApp has limited this number (' || coalesce(nullif(btrim(p_why), ''), 'limited') || '). '
                   || 'Lingo still answers customers but sends no follow-ups until it clears.', 400)
   where user_id = p_user and blocked_at is null and can_send is distinct from 'LIMITED';
  if found then
    insert into lingo_feeder.events (user_id, type, detail)
    values (p_user, 'number_problem', jsonb_build_object('limited', true, 'source', p_source, 'error', left(p_why, 300)));
  end if;
  return found;
end $$;

-- Every failed send is logged as a send_failed event (bot_save_turn, bot_statuses, bot_set_wa_ids):
-- one trigger reads them all.
create or replace function lingo_feeder.on_send_failed() returns trigger
language plpgsql security definer set search_path = lingo_feeder, public as $$
declare k text := lingo_feeder.send_error_kind(new.detail->>'error');
begin
  if new.user_id is null or k is null then return null; end if;
  if k = 'blocked' then perform lingo_feeder.mark_blocked(new.user_id, left(new.detail->>'error', 160), 'send');
  else perform lingo_feeder.mark_limited(new.user_id, left(new.detail->>'error', 160), 'send'); end if;
  return null;
end $$;
drop trigger if exists on_send_failed on lingo_feeder.events;
create trigger on_send_failed after insert on lingo_feeder.events
  for each row when (new.type = 'send_failed') execute function lingo_feeder.on_send_failed();

-- ---------------------------------------------------------------------
-- The webhook's number: a blocked number gets no AI reply (Meta would refuse it anyway).
-- ---------------------------------------------------------------------
create or replace function lingo_feeder.bot_number(p jsonb) returns jsonb
language plpgsql security definer set search_path = lingo_feeder, public as $$
declare n lingo_feeder.numbers; s lingo_feeder.sellers; v_token text; v_secret text;
begin
  if coalesce(p->>'phone_number_id', '') <> '' then
    select * into n from lingo_feeder.numbers where phone_number_id = p->>'phone_number_id';
    if n.phone_number_id is null then
      if not exists (select 1 from lingo_feeder.events where type = 'unknown_number' and detail->>'phone_number_id' = p->>'phone_number_id' and created_at > now() - interval '1 hour') then
        insert into lingo_feeder.events (type, detail) values ('unknown_number', jsonb_build_object('phone_number_id', left(p->>'phone_number_id', 40)));
      end if;
      return jsonb_build_object('ok', false, 'why', 'unknown number');
    end if;
    select * into s from lingo_feeder.sellers where user_id = n.user_id;
    if n.status = 'disabled' then return jsonb_build_object('ok', false, 'why', 'number disabled'); end if;
    if n.blocked_at is not null then return jsonb_build_object('ok', false, 'why', 'number blocked by WhatsApp'); end if;
  else
    select * into s from lingo_feeder.sellers where user_id = nullif(p->>'user_id', '')::uuid;
    if s.user_id is null then return jsonb_build_object('ok', false, 'why', 'unknown seller'); end if;
    select * into n from lingo_feeder.numbers where user_id = s.user_id;
  end if;
  if n.token_secret_id is not null then select decrypted_secret into v_token from vault.decrypted_secrets where id = n.token_secret_id; end if;
  if n.app_secret_id is not null then select decrypted_secret into v_secret from vault.decrypted_secrets where id = n.app_secret_id; end if;
  return jsonb_build_object(
    'ok', true, 'user_id', s.user_id, 'phone_number_id', n.phone_number_id, 'waba_id', n.waba_id,
    'connect_mode', coalesce(n.connect_mode, 'manual'), 'number_status', n.status,
    'token', v_token, 'app_secret', v_secret, 'seller', lingo_feeder.seller_info(s.user_id));
end $$;

-- ---------------------------------------------------------------------
-- Follow-ups: never from a blocked or limited number (same as 0039 otherwise).
-- ---------------------------------------------------------------------
create or replace function lingo_feeder.bot_due_followups(p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = lingo_feeder, public as $$
declare
  t jsonb := coalesce(lingo_feeder.setting('timing'), '{}'::jsonb);
  v_quiet int := coalesce((t->>'no_reply_hours')::int, 3);
  v_after int := coalesce((t->>'followup_hours')::int, 3);
  v_from int := coalesce((t->>'followup_from')::int, 8);
  v_to int := coalesce((t->>'followup_to')::int, 21);
  v_hour int := extract(hour from now() at time zone 'Asia/Colombo');
  v_texts jsonb := coalesce(lingo_feeder.setting('texts'), '{}'::jsonb);
  v_items jsonb;
begin
  -- We spoke last and they went quiet: "stopped replying" ("new" stays "only clicked the ad").
  update lingo_feeder.chats c set status = 'no_reply', status_at = now()
   where not c.test and c.status in ('asking', 'ordering') and c.last_out_at >= c.last_in_at
     and c.last_msg_at < now() - make_interval(hours => v_quiet);

  if v_hour < v_from or v_hour >= v_to then return jsonb_build_object('items', '[]'::jsonb); end if;

  with due as (
    select c.user_id, c.phone, c.profile_name, c.lang, c.product_id, c.details
      from lingo_feeder.chats c
      join lingo_feeder.sellers s on s.user_id = c.user_id and s.status = 'live'
      join lingo_feeder.numbers n on n.user_id = c.user_id and n.status = 'connected' and n.token_secret_id is not null
                                 and n.blocked_at is null and coalesce(n.can_send, 'AVAILABLE') = 'AVAILABLE'
     where not c.test and not c.needs_call
       and c.status in ('new', 'asking', 'ordering', 'no_reply')
       and (c.paused_until is null or c.paused_until < now())
       and c.last_out_at >= c.last_in_at
       and c.last_msg_at < now() - make_interval(hours => v_after)
       and c.last_in_at > now() - interval '23 hours'
       and (c.followed_up_at is null or c.followed_up_at < c.last_in_at)
     order by c.last_msg_at
     limit least(coalesce((p->>'limit')::int, 50), 200)
     for update of c skip locked
  ),
  marked as (
    update lingo_feeder.chats c set followed_up_at = now(), last_out_at = now(), last_msg_at = now()
      from due where c.user_id = due.user_id and c.phone = due.phone returning c.phone
  ),
  rendered as (
    select d.*, n.phone_number_id, n.token_secret_id,
           btrim(regexp_replace(regexp_replace(
             replace(replace(coalesce(nullif(v_texts->'followup'->>d.lang, ''), v_texts->'followup'->>'si', ''),
               '{name}', coalesce(split_part(coalesce(nullif(d.details->>'name', ''), lingo_feeder.first_name(d.profile_name), ''), ' ', 1), '')),
               '{product}', coalesce((select pr.name from lingo_feeder.products pr where pr.product_id = d.product_id), '')),
             '[ \t]{2,}', ' ', 'g'), ' ([!?.,])', '\1', 'g')) as body,
           coalesce(nullif(v_texts->'btn_order'->>d.lang, ''), v_texts->'btn_order'->>'si', 'Order') as btn
      from due d join lingo_feeder.numbers n on n.user_id = d.user_id
  ),
  saved as (
    insert into lingo_feeder.messages (user_id, phone, role, kind, content, note, meta, route)
    select r.user_id, r.phone, 'b', 'buttons', r.body, '[follow-up: asked if they want to order]', jsonb_build_object('buttons', jsonb_build_array(left(r.btn, 20))), 'followup'
      from rendered r where r.body <> ''
    returning id, user_id, phone
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'msg_id', sv.id, 'user_id', r.user_id, 'phone_number_id', r.phone_number_id,
           'token', (select decrypted_secret from vault.decrypted_secrets where id = r.token_secret_id),
           'to', r.phone, 'text', r.body, 'button', left(r.btn, 20))), '[]'::jsonb)
    into v_items
    from rendered r join saved sv on sv.user_id = r.user_id and sv.phone = r.phone;
  return jsonb_build_object('items', v_items);
end $$;

-- Follow-up send results: a refused follow-up is now a send_failed event too (so a ban is caught).
create or replace function lingo_feeder.bot_set_wa_ids(p jsonb) returns jsonb
language plpgsql security definer set search_path = lingo_feeder, public as $$
declare x jsonb; m lingo_feeder.messages;
begin
  for x in select * from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
    update lingo_feeder.messages
       set wa_id = coalesce(nullif(x->>'wa_id', ''), wa_id),
           status = case when x->>'error' is not null then 'failed' when nullif(x->>'wa_id', '') is not null then 'sent' else status end
     where id = (x->>'msg_id')::bigint
    returning * into m;
    if m.id is not null and x->>'error' is not null then
      insert into lingo_feeder.events (user_id, phone, type, detail)
      values (m.user_id, m.phone, 'send_failed', jsonb_build_object('error', left(x->>'error', 500), 'route', 'followup'));
    end if;
  end loop;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Health check: token, number status and Meta's health_status (phone, WABA, business, app).
--   p = { phone_number_id, ok, error, info: { status, can_send, health_errors, name_status, … } }
-- ---------------------------------------------------------------------
create or replace function lingo_feeder.bot_save_check(p jsonb) returns jsonb
language plpgsql security definer set search_path = lingo_feeder, public as $$
declare
  v_ok boolean := coalesce((p->>'ok')::boolean, false);
  i jsonb := coalesce(p->'info', '{}'::jsonb);
  n lingo_feeder.numbers;
  v_st text := upper(coalesce(i->>'status', ''));
  v_can text := upper(coalesce(i->>'can_send', ''));
  v_why text := nullif(btrim(coalesce(i->>'health_errors', '')), '');
  v_blocked boolean;
  v_limited boolean;
  v_warn text;
begin
  select * into n from lingo_feeder.numbers where phone_number_id = p->>'phone_number_id';
  if n.phone_number_id is null then return jsonb_build_object('ok', false); end if;

  if not v_ok then
    -- Meta didn't answer or refused the token. Error 131031 / 368 here also means the account is disabled.
    if lingo_feeder.send_error_kind(p->>'error') = 'blocked' then
      perform lingo_feeder.mark_blocked(n.user_id, left(p->>'error', 160), 'check');
      update lingo_feeder.numbers set last_check_at = now(), last_check = i where phone_number_id = n.phone_number_id;
      return jsonb_build_object('ok', true, 'state', 'blocked');
    end if;
    update lingo_feeder.numbers set
      status = case when status = 'disabled' then status else 'problem' end,
      problem = case when blocked_at is not null then problem else left(coalesce(p->>'error', 'WhatsApp did not answer'), 300) end,
      last_check_at = now(), last_check = i
     where phone_number_id = n.phone_number_id;
    if n.status is distinct from 'problem' then
      insert into lingo_feeder.events (user_id, type, detail) values (n.user_id, 'number_problem', jsonb_build_object('error', left(p->>'error', 300)));
    end if;
    return jsonb_build_object('ok', true, 'state', 'problem');
  end if;

  v_blocked := v_can = 'BLOCKED' or v_st in ('BANNED', 'DISCONNECTED', 'DELETED');
  v_limited := not v_blocked and (v_can = 'LIMITED' or v_st in ('FLAGGED', 'RESTRICTED', 'RATE_LIMITED'));
  v_warn := case
    when v_limited then left('WhatsApp has limited this number' || coalesce(' (' || v_why || ')', case when v_st not in ('', 'CONNECTED') then ' (' || lower(v_st) || ')' else '' end)
                             || '. Lingo still answers customers but sends no follow-ups until it clears.', 400)
    when upper(coalesce(i->>'name_status', '')) in ('DECLINED', 'REJECTED') then
      'WhatsApp declined this number''s display name. Use a name that matches your business portfolio or website, or Meta may limit the number.'
  end;

  if v_blocked then
    perform lingo_feeder.mark_blocked(n.user_id, coalesce(v_why, case when v_st <> '' then 'number ' || lower(v_st) else 'account blocked' end), 'check');
    update lingo_feeder.numbers set
      status = case when status = 'disabled' then status else 'problem' end, can_send = 'BLOCKED',
      display_phone = coalesce(nullif(i->>'display_phone_number', ''), display_phone),
      verified_name = coalesce(nullif(i->>'verified_name', ''), verified_name),
      quality_rating = coalesce(nullif(i->>'quality_rating', ''), quality_rating),
      last_check_at = now(), last_check = i
     where phone_number_id = n.phone_number_id;
    return jsonb_build_object('ok', true, 'state', 'blocked');
  end if;

  -- An answer without health_status (the n8n check from before 0054) can't tell a ban was lifted: keep it.
  if v_can = '' and n.blocked_at is not null then
    update lingo_feeder.numbers set last_check_at = now(), last_check = i where phone_number_id = n.phone_number_id;
    return jsonb_build_object('ok', true, 'state', 'blocked');
  end if;

  -- Meta says it can send (maybe limited): connected again; a ban that was lifted is cleared.
  update lingo_feeder.numbers set
    status = case when status = 'disabled' then status else 'connected' end,
    can_send = case when v_limited then 'LIMITED' when v_can in ('AVAILABLE', 'LIMITED') then v_can else can_send end,
    blocked_at = null, warning = case when v_can = '' and v_warn is null then warning else v_warn end, problem = null,
    display_phone = coalesce(nullif(i->>'display_phone_number', ''), display_phone),
    verified_name = coalesce(nullif(i->>'verified_name', ''), verified_name),
    quality_rating = coalesce(nullif(i->>'quality_rating', ''), quality_rating),
    last_check_at = now(), last_check = i
   where phone_number_id = n.phone_number_id;
  if n.status = 'problem' or n.blocked_at is not null then
    insert into lingo_feeder.events (user_id, type, detail)
    values (n.user_id, 'number_ok', jsonb_build_object('was_blocked', n.blocked_at is not null, 'can_send', v_can));
  end if;
  if v_limited and n.can_send is distinct from 'LIMITED' then
    insert into lingo_feeder.events (user_id, type, detail) values (n.user_id, 'number_problem', jsonb_build_object('limited', true, 'source', 'check', 'error', v_warn));
  end if;
  return jsonb_build_object('ok', true, 'state', case when v_limited then 'limited' else 'available' end);
end $$;

-- ---------------------------------------------------------------------
-- Grants: only the service role runs these.
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'lingo_feeder.mark_blocked(uuid,text,text)', 'lingo_feeder.mark_limited(uuid,text,text)', 'lingo_feeder.on_send_failed()',
    'lingo_feeder.bot_number(jsonb)', 'lingo_feeder.bot_due_followups(jsonb)', 'lingo_feeder.bot_set_wa_ids(jsonb)', 'lingo_feeder.bot_save_check(jsonb)']
  loop
    execute format('revoke execute on function %s from public', f);
    execute format('revoke execute on function %s from anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function lingo_feeder.send_error_kind(text) to service_role;
