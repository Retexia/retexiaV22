-- 0074: Lami becomes the whole social media manager. Only new lami_ tables and functions; nothing that exists is changed.
--   lami_brains     how Lami behaves for one shop: voice, delivery, hours, what he may do by himself, comment rules, playlist
--   lami_faqs       questions and answers the owner taught him
--   lami_media      photo library
--   lami_campaigns  offers and occasions
--   lami_slots      the playlist: what goes out, on which day and time
--   lami_channels   connected Facebook Page, Instagram, WhatsApp number (the token stays in Vault)
--   lami_people     customers
--   lami_chats      one conversation with one customer on one channel
--   lami_messages   every message in and out
--   lami_comments   every comment and what Lami did with it
--   lami_orders     orders taken in chats
--   lami_talks      the owner's own chat with Lami
--   lami_sends      a post going out to one channel (never twice)
--   lami_events     what happened, for "Activity"
--   lami_thoughts   what every AI answer cost
-- People read only their own shop (RLS). Writes happen only on the server, with the service role.
-- Nothing is sent to Meta while lami_settings "live_sending" is not {"on": true}; the default is off.
begin;

create table if not exists public.lami_brains (
  shop_id uuid primary key references public.lami_shops (id) on delete cascade,
  tone text not null default 'friendly' check (tone in ('friendly', 'funny', 'polite', 'premium')),
  reply_length text not null default 'short' check (reply_length in ('short', 'medium')),
  emojis boolean not null default true,
  address text not null default '' check (char_length(address) <= 200),
  delivery text not null default '' check (char_length(delivery) <= 400),
  payment text not null default '' check (char_length(payment) <= 300),
  returns text not null default '' check (char_length(returns) <= 300),
  hours jsonb not null default '{"always": true, "from": "09:00", "to": "20:00"}',
  extra text not null default '' check (char_length(extra) <= 1500),
  never_say text not null default '' check (char_length(never_say) <= 500),
  human_words jsonb not null default '["complaint", "refund", "manager", "damaged", "wrong item", "පැමිණිල්ල", "සල්ලි ආපහු", "කැඩිලා"]',
  -- off = Lami only watches, suggest = he writes and the owner sends, auto = he answers by himself
  replies text not null default 'suggest' check (replies in ('off', 'suggest', 'auto')),
  comments text not null default 'suggest' check (comments in ('off', 'suggest', 'auto')),
  take_orders boolean not null default true,
  health_block boolean not null default true,
  comment_rules jsonb not null default '{"hide_phones": true, "hide_links": true, "hide_words": [], "hide_rude": true, "private": true, "first_comment": ""}',
  -- off = the owner plans, ask = Lami plans and asks first, auto = approved by himself
  autopilot text not null default 'ask' check (autopilot in ('off', 'ask', 'auto')),
  posts_a_day int not null default 1 check (posts_a_day between 0 and 5),
  stories_a_day int not null default 0 check (stories_a_day between 0 and 5),
  post_times jsonb not null default '["18:30"]',
  story_times jsonb not null default '["12:00"]',
  mix jsonb not null default '{"product": 50, "offer": 15, "tip": 15, "question": 10, "story": 10}',
  limit_answers int not null default 500 check (limit_answers >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.lami_faqs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 300),
  answer text not null check (char_length(answer) between 1 and 800),
  active boolean not null default true,
  used int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists lami_faqs_shop on public.lami_faqs (shop_id, created_at desc);

create table if not exists public.lami_media (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  path text not null,
  note text not null default '' check (char_length(note) <= 200),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lami_media_shop on public.lami_media (shop_id, created_at desc);

create table if not exists public.lami_campaigns (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  occasion text,
  offer text not null default '' check (char_length(offer) <= 300),
  starts date not null,
  ends date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends >= starts)
);
create index if not exists lami_campaigns_shop on public.lami_campaigns (shop_id, starts);

create table if not exists public.lami_slots (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  day date not null,
  time text not null default '18:30' check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  format text not null default 'post' check (format in ('post', 'story', 'reel')),
  topic text not null default 'product' check (topic in ('product', 'offer', 'tip', 'question', 'story', 'occasion')),
  title text not null default '' check (char_length(title) <= 120),
  idea text not null default '' check (char_length(idea) <= 600),
  why text not null default '' check (char_length(why) <= 300),
  product_id uuid references public.lami_products (id) on delete set null,
  campaign_id uuid references public.lami_campaigns (id) on delete set null,
  style text not null default 'Let Lami choose',
  language text check (language in ('Sinhala', 'English')),
  post_id uuid references public.lami_posts (id) on delete set null,
  status text not null default 'planned' check (status in ('planned', 'approved', 'posted', 'skipped', 'failed')),
  problem text,
  made_by text not null default 'lami' check (made_by in ('lami', 'owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lami_slots_day on public.lami_slots (shop_id, day, time);
create unique index if not exists lami_slots_post on public.lami_slots (post_id) where post_id is not null;

create table if not exists public.lami_channels (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  kind text not null check (kind in ('facebook', 'instagram', 'whatsapp')),
  external_id text not null,
  name text not null default '',
  status text not null default 'connected' check (status in ('connected', 'reconnect', 'off')),
  token_secret uuid,           -- Vault secret, never shown to a browser
  details jsonb not null default '{}',
  connected_at timestamptz not null default now(),
  unique (kind, external_id)   -- one Page or number belongs to one shop only
);
create index if not exists lami_channels_shop on public.lami_channels (shop_id);

create table if not exists public.lami_people (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  channel text not null check (channel in ('facebook', 'instagram', 'whatsapp')),
  external_id text not null,
  practice boolean not null default false,
  name text not null default '' check (char_length(name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 400),
  language text check (language in ('si', 'sg', 'en', 'ta')),
  tags jsonb not null default '[]',
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  unique (shop_id, channel, external_id)
);
create index if not exists lami_people_shop on public.lami_people (shop_id, last_at desc);

create table if not exists public.lami_chats (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  person_id uuid not null unique references public.lami_people (id) on delete cascade,
  channel text not null check (channel in ('facebook', 'instagram', 'whatsapp')),
  practice boolean not null default false,
  status text not null default 'open' check (status in ('open', 'needs_you', 'done')),
  why text not null default '' check (char_length(why) <= 300),   -- why the owner is needed
  paused boolean not null default false,                          -- the owner took over: Lami is quiet here
  unread int not null default 0,
  last_text text not null default '',
  last_from text not null default 'customer',
  last_at timestamptz not null default now(),
  window_until timestamptz,                                       -- Meta's 24 hours to answer freely
  product_id uuid references public.lami_products (id) on delete set null,
  intent text,
  heat int not null default 0 check (heat between 0 and 100),     -- how close to buying
  memo text not null default '' check (char_length(memo) <= 600),
  draft jsonb,                                                    -- Lami's suggested reply
  busy_until timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists lami_chats_shop on public.lami_chats (shop_id, last_at desc);

create table if not exists public.lami_messages (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  chat_id uuid not null references public.lami_chats (id) on delete cascade,
  who text not null check (who in ('customer', 'lami', 'owner', 'note')),
  text text not null default '' check (char_length(text) <= 4000),
  kind text not null default 'text' check (kind in ('text', 'picture', 'voice', 'file', 'order', 'other')),
  external_id text,
  state text not null default 'received' check (state in ('received', 'practice', 'sending', 'sent', 'failed')),
  problem text,
  at timestamptz not null default now()
);
create index if not exists lami_messages_chat on public.lami_messages (chat_id, at);
create unique index if not exists lami_messages_once on public.lami_messages (shop_id, external_id) where external_id is not null;

create table if not exists public.lami_comments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  channel text not null check (channel in ('facebook', 'instagram')),
  external_id text not null,
  practice boolean not null default false,
  post_ref text,
  post_text text not null default '',
  product_id uuid references public.lami_products (id) on delete set null,
  author text not null default '',
  text text not null default '' check (char_length(text) <= 4000),
  mood text check (mood in ('good', 'question', 'neutral', 'bad', 'spam')),
  action text not null default 'waiting' check (action in ('waiting', 'suggested', 'replied', 'hidden', 'needs_you', 'nothing')),
  reply text not null default '' check (char_length(reply) <= 1000),
  private_text text not null default '' check (char_length(private_text) <= 1000),
  reason text not null default '' check (char_length(reason) <= 300),
  problem text,
  at timestamptz not null default now(),
  acted_at timestamptz,
  unique (shop_id, external_id)
);
create index if not exists lami_comments_shop on public.lami_comments (shop_id, at desc);

create table if not exists public.lami_orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  number int not null,
  person_id uuid references public.lami_people (id) on delete set null,
  chat_id uuid references public.lami_chats (id) on delete set null,
  practice boolean not null default false,
  product_id uuid references public.lami_products (id) on delete set null,
  product_name text not null default '',
  price text not null default '',
  qty int not null default 1 check (qty between 1 and 999),
  name text not null default '' check (char_length(name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  address text not null default '' check (char_length(address) <= 400),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'new' check (status in ('new', 'confirmed', 'packed', 'sent', 'delivered', 'cancelled')),
  taken_by text not null default 'lami' check (taken_by in ('lami', 'owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, number)
);
create index if not exists lami_orders_shop on public.lami_orders (shop_id, created_at desc);

create table if not exists public.lami_talks (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  who text not null check (who in ('owner', 'lami')),
  text text not null check (char_length(text) <= 4000),
  steps jsonb not null default '[]',   -- what Lami offers to do; the owner presses yes
  at timestamptz not null default now()
);
create index if not exists lami_talks_shop on public.lami_talks (shop_id, at desc);

create table if not exists public.lami_sends (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  slot_id uuid not null references public.lami_slots (id) on delete cascade,
  channel_id uuid not null references public.lami_channels (id) on delete cascade,
  status text not null default 'sending' check (status in ('sending', 'sent', 'retry', 'failed')),
  tries int not null default 0,
  container text,
  external_id text,
  link text,
  problem text,
  next_at timestamptz,
  at timestamptz not null default now(),
  unique (slot_id, channel_id)   -- a post reaches one channel once
);
create index if not exists lami_sends_shop on public.lami_sends (shop_id, at desc);

create table if not exists public.lami_events (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  what text not null,
  details jsonb not null default '{}',
  at timestamptz not null default now()
);
create index if not exists lami_events_shop on public.lami_events (shop_id, id desc);

create table if not exists public.lami_thoughts (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  what text not null,           -- reply, comment, plan, talk, words
  ok boolean not null default true,
  problem text,
  credits numeric not null default 0,
  cost_lkr numeric not null default 0,
  ms int not null default 0,
  at timestamptz not null default now()
);
create index if not exists lami_thoughts_shop on public.lami_thoughts (shop_id, at desc);

/* ------------------------------------------------------------ who sees what --- */

do $$ declare t text; begin
  foreach t in array array['lami_brains', 'lami_faqs', 'lami_media', 'lami_campaigns', 'lami_slots', 'lami_channels', 'lami_people', 'lami_chats', 'lami_messages', 'lami_comments', 'lami_orders', 'lami_talks', 'lami_sends', 'lami_events', 'lami_thoughts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if t <> 'lami_channels' then execute format('grant select on public.%I to authenticated', t); end if;
    execute format('drop policy if exists "lami own" on public.%I', t);
    execute format('create policy "lami own" on public.%I for select to authenticated using (shop_id = (select public.lami_my_shop()))', t);
  end loop;
end $$;
-- The browser may know that a Page is connected, never where its token is kept.
grant select (id, shop_id, kind, external_id, name, status, connected_at) on public.lami_channels to authenticated;

/* ------------------------------------------------------------------ the inbox --- */

-- One message from a customer. The same message twice (Meta repeats itself) is saved once: "new" says which.
-- p: {channel, person, name, text, kind, external_id, practice, at}
create or replace function public.lami_receive(p_shop uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare who public.lami_people; chat public.lami_chats; mid uuid; prac boolean := coalesce((p->>'practice')::boolean, false); body text := left(coalesce(p->>'text', ''), 4000);
begin
  if coalesce(p->>'person', '') = '' then return jsonb_build_object('ok', false); end if;
  insert into public.lami_people (shop_id, channel, external_id, practice, name, phone)
  values (p_shop, p->>'channel', p->>'person', prac, left(coalesce(p->>'name', ''), 120), left(coalesce(p->>'phone', ''), 30))
  on conflict (shop_id, channel, external_id) do update set last_at = now(), name = case when public.lami_people.name = '' then excluded.name else public.lami_people.name end
  returning * into who;
  insert into public.lami_chats (shop_id, person_id, channel, practice) values (p_shop, who.id, who.channel, who.practice)
  on conflict (person_id) do update set last_at = public.lami_chats.last_at returning * into chat;
  insert into public.lami_messages (shop_id, chat_id, who, text, kind, external_id, state)
  values (p_shop, chat.id, 'customer', body, coalesce(p->>'kind', 'text'), nullif(p->>'external_id', ''), case when who.practice then 'practice' else 'received' end)
  on conflict (shop_id, external_id) where external_id is not null do nothing returning id into mid;
  if mid is null then return jsonb_build_object('ok', true, 'new', false, 'chat', chat.id); end if;
  update public.lami_chats set unread = unread + 1, last_text = left(body, 200), last_from = 'customer', last_at = now(), draft = null,
    window_until = now() + interval '24 hours', status = case when status = 'done' then 'open' else status end where id = chat.id;
  return jsonb_build_object('ok', true, 'new', true, 'chat', chat.id, 'message', mid);
end $$;

-- Only one answer is written at a time for a chat. True = you may think now.
create or replace function public.lami_take_chat(p_chat uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  update public.lami_chats set busy_until = now() + interval '90 seconds' where id = p_chat and (busy_until is null or busy_until < now());
  return found;
end $$;

-- AI answers left this month (Sri Lanka time). Failed ones are free.
create or replace function public.lami_answers_left(p_shop uuid)
returns int language sql stable security definer set search_path to 'public' as $$
  select greatest(0, coalesce((select limit_answers from public.lami_brains where shop_id = p_shop), 500)
    - (select count(*)::int from public.lami_thoughts where shop_id = p_shop and ok and at >= (date_trunc('month', now() at time zone 'Asia/Colombo') at time zone 'Asia/Colombo')));
$$;

-- A new order gets the shop's next number. The shop row is locked, so two orders never share one.
create or replace function public.lami_order(p_shop uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare n int; o public.lami_orders; prod public.lami_products; c public.lami_chats;
begin
  perform 1 from public.lami_shops where id = p_shop for update;
  if not found then return null; end if;
  select * into prod from public.lami_products where id = nullif(p->>'product_id', '')::uuid and shop_id = p_shop;
  select * into c from public.lami_chats where id = nullif(p->>'chat_id', '')::uuid and shop_id = p_shop;
  select coalesce(max(number), 1000) + 1 into n from public.lami_orders where shop_id = p_shop;
  insert into public.lami_orders (shop_id, number, person_id, chat_id, practice, product_id, product_name, price, qty, name, phone, address, note, taken_by)
  values (p_shop, n, c.person_id, c.id, coalesce(c.practice, false), prod.id, coalesce(prod.name, left(coalesce(p->>'product_name', ''), 80)), coalesce(prod.price, ''),
    least(999, greatest(1, coalesce((p->>'qty')::int, 1))), left(coalesce(p->>'name', ''), 120), left(coalesce(p->>'phone', ''), 30), left(coalesce(p->>'address', ''), 400),
    left(coalesce(p->>'note', ''), 500), case when p->>'taken_by' = 'owner' then 'owner' else 'lami' end) returning * into o;
  if c.person_id is not null then
    update public.lami_people set name = case when o.name <> '' then o.name else name end, phone = case when o.phone <> '' then o.phone else phone end,
      address = case when o.address <> '' then o.address else address end where id = c.person_id;
  end if;
  return jsonb_build_object('id', o.id, 'number', o.number);
end $$;

/* ------------------------------------------------------------------- numbers --- */

-- Everything the Home and Reports pages count. Practice chats are never counted as customers.
create or replace function public.lami_numbers(p_shop uuid, p_days int default 30)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with span as (select ((now() at time zone 'Asia/Colombo')::date - (least(greatest(p_days, 1), 90) - 1)) as first_day),
  days as (select generate_series((select first_day from span), (now() at time zone 'Asia/Colombo')::date, interval '1 day')::date as d),
  m as (select (x.at at time zone 'Asia/Colombo')::date as d, x.who, x.chat_id from public.lami_messages x join public.lami_chats c on c.id = x.chat_id
         where x.shop_id = p_shop and not c.practice and x.at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'),
  o as (select (created_at at time zone 'Asia/Colombo')::date as d, status from public.lami_orders where shop_id = p_shop and not practice and created_at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'),
  c as (select action from public.lami_comments where shop_id = p_shop and not practice and at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo')
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object('day', d, 'messages', (select count(*) from m where m.d = days.d and who = 'customer'), 'answers', (select count(*) from m where m.d = days.d and who = 'lami'), 'orders', (select count(*) from o where o.d = days.d)) order by d) from days),
    'messages', (select count(*) from m where who = 'customer'), 'by_lami', (select count(*) from m where who = 'lami'), 'by_owner', (select count(*) from m where who = 'owner'),
    'chats', (select count(distinct chat_id) from m), 'orders', (select count(*) from o where status <> 'cancelled'),
    'comments', (select count(*) from c), 'comments_answered', (select count(*) from c where action = 'replied'), 'comments_hidden', (select count(*) from c where action = 'hidden'),
    'posts', (select count(*) from public.lami_jobs where shop_id = p_shop and kind = 'post' and step = 'done' and created_at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'),
    'videos', (select count(*) from public.lami_jobs where shop_id = p_shop and kind = 'video' and step = 'done' and created_at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'),
    'cost_pictures', (select coalesce(round(sum(cost_lkr), 2), 0) from public.lami_jobs where shop_id = p_shop and created_at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'),
    'cost_thinking', (select coalesce(round(sum(cost_lkr), 2), 0) from public.lami_thoughts where shop_id = p_shop and at >= (select first_day from span)::timestamp at time zone 'Asia/Colombo'));
$$;

-- The small numbers in the menu.
create or replace function public.lami_waiting(p_shop uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'inbox', (select count(*) from public.lami_chats where shop_id = p_shop and not practice and (status = 'needs_you' or (unread > 0 and status <> 'done'))),
    'comments', (select count(*) from public.lami_comments where shop_id = p_shop and not practice and action in ('suggested', 'needs_you')),
    'orders', (select count(*) from public.lami_orders where shop_id = p_shop and not practice and status = 'new'),
    'posts', (select count(*) from public.lami_posts where shop_id = p_shop and status = 'ready'));
$$;

/* ------------------------------------------------------------ connection keys --- */

create or replace function public.lami_channel_token(p_channel uuid)
returns text language plpgsql stable security definer set search_path to 'public', 'vault' as $$
declare v text;
begin
  select s.decrypted_secret into v from vault.decrypted_secrets s join public.lami_channels c on c.token_secret = s.id where c.id = p_channel and c.status = 'connected';
  return v;
end $$;

do $$ declare f text; begin
  foreach f in array array['lami_receive(uuid, jsonb)', 'lami_take_chat(uuid)', 'lami_answers_left(uuid)', 'lami_order(uuid, jsonb)', 'lami_numbers(uuid, int)', 'lami_waiting(uuid)', 'lami_channel_token(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

insert into public.lami_settings (key, value, note) values
  ('live_sending', '{"on": false}', 'Nothing goes to Facebook, Instagram or WhatsApp while this is off. Only the owner switches it on.')
on conflict (key) do nothing;

commit;
