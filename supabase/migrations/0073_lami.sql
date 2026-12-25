-- 0073: Lami, the virtual social media manager (lami.retexia.com).
-- Only new things, all named lami_: nothing in Post, Lingo, Feeder, Plan or the website changes.
--   lami_access    who may enter (closed list: the owner's login and the test shops)
--   lami_shops     one shop per login: brand, style, own rules, language, monthly limits
--   lami_products  the shop's products (real photo, price, facts)
--   lami_posts     one post: the picture shown now, its caption, its video, approval and day
--   lami_jobs      every order sent to n8n (post, redo, video) with its real cost
--   lami_memory    the last ideas of each shop, so the next post looks different
--   lami_settings  server only: the secret n8n addresses
-- People read only their own shop (RLS). Nobody writes from the browser: the website's server and n8n
-- write with the service role through the functions below.
-- One click = one order: lami_start keeps the click's key (unique), and lami_claim hands a job to n8n once.
begin;

create table if not exists public.lami_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.lami_shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  about text not null default '' check (char_length(about) <= 300),
  phone text not null default '' check (char_length(phone) <= 30),
  logo_path text,
  ui_language text not null default 'en' check (ui_language in ('en', 'si')),
  post_language text not null default 'Sinhala' check (post_language in ('Sinhala', 'English')),
  style text not null default 'Let Lami choose',
  rules text not null default '' check (char_length(rules) <= 500),
  ready boolean not null default false,
  limit_posts int not null default 30 check (limit_posts >= 0),
  limit_redos int not null default 10 check (limit_redos >= 0),
  limit_videos int not null default 2 check (limit_videos >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lami_products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  price text not null default '' check (char_length(price) <= 20),
  facts text not null default '' check (char_length(facts) <= 400),
  photo_path text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lami_products_shop on public.lami_products (shop_id, created_at desc);

create table if not exists public.lami_posts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  product_id uuid references public.lami_products (id) on delete set null,
  product_name text not null default '',
  status text not null default 'making' check (status in ('making', 'ready', 'failed', 'approved')),
  size text not null default 'Post (4:5)',
  style text not null default 'Let Lami choose',
  picture_path text,
  headline text not null default '',
  caption text not null default '',
  sure boolean not null default false,        -- Lami's own check passed
  watch_words jsonb not null default '[]',    -- words Lami could not read back
  video_path text,
  video_sure boolean not null default false,
  video_notes jsonb not null default '[]',
  day date,                                   -- the day it is planned for, once approved
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lami_posts_shop on public.lami_posts (shop_id, created_at desc);
create index if not exists lami_posts_day on public.lami_posts (shop_id, day) where day is not null;

create table if not exists public.lami_jobs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  post_id uuid not null references public.lami_posts (id) on delete cascade,
  kind text not null check (kind in ('post', 'redo', 'video')),
  click uuid not null unique,
  step text not null default 'waiting' check (step in ('waiting', 'thinking', 'drawing', 'checking', 'done', 'failed')),
  request jsonb not null default '{}',
  result jsonb not null default '{}',
  problem text,
  tries int not null default 0,
  credits numeric not null default 0,
  cost_lkr numeric not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  step_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists lami_jobs_shop on public.lami_jobs (shop_id, created_at desc);
create index if not exists lami_jobs_post on public.lami_jobs (post_id, created_at desc);
-- One order at a time for a post, whatever happens in the browser.
create unique index if not exists lami_jobs_one_running on public.lami_jobs (post_id) where step not in ('done', 'failed');

create table if not exists public.lami_memory (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.lami_shops (id) on delete cascade,
  kind text not null check (kind in ('picture', 'video')),
  item jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists lami_memory_shop on public.lami_memory (shop_id, kind, id desc);

create table if not exists public.lami_settings (
  key text primary key,
  value jsonb not null,
  note text,
  updated_at timestamptz not null default now()
);

/* ------------------------------------------------------------ who sees what --- */

alter table public.lami_access enable row level security;
alter table public.lami_shops enable row level security;
alter table public.lami_products enable row level security;
alter table public.lami_posts enable row level security;
alter table public.lami_jobs enable row level security;
alter table public.lami_memory enable row level security;
alter table public.lami_settings enable row level security;

revoke all on public.lami_access, public.lami_shops, public.lami_products, public.lami_posts, public.lami_jobs, public.lami_memory, public.lami_settings from anon, authenticated;
grant all on public.lami_access, public.lami_shops, public.lami_products, public.lami_posts, public.lami_jobs, public.lami_memory, public.lami_settings to service_role;
grant select on public.lami_access, public.lami_shops, public.lami_products, public.lami_posts, public.lami_jobs to authenticated;

-- The signed-in person's shop, only while they are on the list.
create or replace function public.lami_my_shop()
returns uuid language sql stable security definer set search_path to 'public' as $$
  select s.id from public.lami_shops s join public.lami_access a on a.user_id = s.owner_id where s.owner_id = auth.uid();
$$;
revoke all on function public.lami_my_shop() from public, anon;
grant execute on function public.lami_my_shop() to authenticated, service_role;

drop policy if exists "lami access: own" on public.lami_access;
create policy "lami access: own" on public.lami_access for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "lami shops: own" on public.lami_shops;
create policy "lami shops: own" on public.lami_shops for select to authenticated using (id = (select public.lami_my_shop()));
drop policy if exists "lami products: own" on public.lami_products;
create policy "lami products: own" on public.lami_products for select to authenticated using (shop_id = (select public.lami_my_shop()));
drop policy if exists "lami posts: own" on public.lami_posts;
create policy "lami posts: own" on public.lami_posts for select to authenticated using (shop_id = (select public.lami_my_shop()));
drop policy if exists "lami jobs: own" on public.lami_jobs;
create policy "lami jobs: own" on public.lami_jobs for select to authenticated using (shop_id = (select public.lami_my_shop()));

/* ----------------------------------------------------------- what is left --- */

-- Used this month (Sri Lanka time). A failed order doesn't count for the shop.
create or replace function public.lami_used(p_shop uuid, p_kind text)
returns int language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from public.lami_jobs j
   where j.shop_id = p_shop and j.kind = p_kind and j.step <> 'failed'
     and j.created_at >= (date_trunc('month', now() at time zone 'Asia/Colombo') at time zone 'Asia/Colombo');
$$;

create or replace function public.lami_left(p_shop uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'posts', jsonb_build_object('limit', s.limit_posts, 'left', greatest(0, s.limit_posts - public.lami_used(s.id, 'post'))),
    'redos', jsonb_build_object('limit', s.limit_redos, 'left', greatest(0, s.limit_redos - public.lami_used(s.id, 'redo'))),
    'videos', jsonb_build_object('limit', s.limit_videos, 'left', greatest(0, s.limit_videos - public.lami_used(s.id, 'video'))))
  from public.lami_shops s where s.id = p_shop;
$$;

/* ------------------------------------------------------------ start an order --- */

-- p_order: {click, kind, post_id?, product_id?, size, style, mood, language, wish, headline, ...}
-- Answers {ok, new, job_id, post_id} or {ok:false, reason}. The same click always gets the same answer.
create or replace function public.lami_start(p_user uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  shop public.lami_shops; prod public.lami_products; post public.lami_posts; job public.lami_jobs;
  k text := p_order->>'kind'; c uuid := (p_order->>'click')::uuid; lim int; failed int;
begin
  select s.* into shop from public.lami_shops s join public.lami_access a on a.user_id = s.owner_id where s.owner_id = p_user for update of s;
  if shop.id is null then return jsonb_build_object('ok', false, 'reason', 'no_shop'); end if;
  if k not in ('post', 'redo', 'video') or c is null then return jsonb_build_object('ok', false, 'reason', 'bad_order'); end if;

  select * into job from public.lami_jobs where click = c;
  if job.id is not null then
    if job.shop_id <> shop.id then return jsonb_build_object('ok', false, 'reason', 'bad_order'); end if;
    return jsonb_build_object('ok', true, 'new', false, 'job_id', job.id, 'post_id', job.post_id);
  end if;

  if k <> 'post' then
    select * into post from public.lami_posts where id = (p_order->>'post_id')::uuid and shop_id = shop.id for update;
    if post.id is null then return jsonb_build_object('ok', false, 'reason', 'no_post'); end if;
    select * into job from public.lami_jobs where post_id = post.id and step not in ('done', 'failed') limit 1;
    if job.id is not null then return jsonb_build_object('ok', true, 'new', false, 'job_id', job.id, 'post_id', post.id); end if;
    if k = 'video' and (post.picture_path is null or post.size <> 'Story or Reel cover (9:16)') then return jsonb_build_object('ok', false, 'reason', 'not_tall'); end if;
  end if;

  select * into prod from public.lami_products
   where shop_id = shop.id and id = coalesce(post.product_id, (p_order->>'product_id')::uuid);
  if prod.id is null and k <> 'video' then return jsonb_build_object('ok', false, 'reason', 'no_product'); end if;

  -- A post that never got a picture is tried again as a post, not as a redo.
  if k = 'redo' and post.picture_path is null then k := 'post'; end if;

  lim := case k when 'post' then shop.limit_posts when 'redo' then shop.limit_redos else shop.limit_videos end;
  if public.lami_used(shop.id, k) >= lim then return jsonb_build_object('ok', false, 'reason', 'limit_' || k); end if;
  -- Failed orders are free for the shop, but they can't go on for ever.
  select count(*) into failed from public.lami_jobs j where j.shop_id = shop.id and j.step = 'failed' and j.created_at > now() - interval '24 hours';
  if failed >= 8 then return jsonb_build_object('ok', false, 'reason', 'too_many_failed'); end if;

  if post.id is null then
    insert into public.lami_posts (shop_id, product_id, product_name, size, style)
    values (shop.id, prod.id, prod.name, coalesce(p_order->>'size', 'Post (4:5)'), coalesce(p_order->>'style', shop.style)) returning * into post;
  else
    update public.lami_posts set
      status = case when k = 'video' then status else 'making' end,
      style = coalesce(p_order->>'style', style), updated_at = now()
     where id = post.id returning * into post;
  end if;

  insert into public.lami_jobs (shop_id, post_id, kind, click, request)
  values (shop.id, post.id, k, c, (p_order - 'click' - 'kind' - 'post_id') || jsonb_build_object('product_id', prod.id))
  returning * into job;
  return jsonb_build_object('ok', true, 'new', true, 'job_id', job.id, 'post_id', post.id);
end $$;

/* --------------------------------------------------------------- n8n's side --- */

-- n8n takes the job. Only the first call gets it, so a job can never be made (or charged) twice.
create or replace function public.lami_claim(p_job uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare j public.lami_jobs; s public.lami_shops; p public.lami_products; t public.lami_posts; r jsonb; f jsonb; files jsonb := '[]';
begin
  update public.lami_jobs set step = 'thinking', started_at = now(), step_at = now() where id = p_job and step = 'waiting' returning * into j;
  if j.id is null then return jsonb_build_object('ok', false); end if;
  select * into s from public.lami_shops where id = j.shop_id;
  select * into t from public.lami_posts where id = j.post_id;
  select * into p from public.lami_products where id = coalesce((j.request->>'product_id')::uuid, t.product_id) and shop_id = s.id;
  r := j.request;
  if p.id is not null then files := files || jsonb_build_object('name', 'Product_photo', 'path', p.photo_path); end if;
  if j.kind = 'video' then
    files := files || jsonb_build_object('name', 'Finished_Lami_picture', 'path', t.picture_path);
    f := jsonb_build_object('Motion', coalesce(r->>'motion', 'Surprise me'), 'Your own idea', coalesce(r->>'wish', ''), 'Length', coalesce(r->>'length', '5 seconds'),
      'Quality', coalesce(r->>'quality', 'Test (cheap, not sharp)'), 'Energy', coalesce(r->>'energy', 'Crazy'), 'Music', coalesce(r->>'music', 'Let Lami choose'));
  else
    if s.logo_path is not null then files := files || jsonb_build_object('name', 'Logo', 'path', s.logo_path); end if;
    f := jsonb_build_object('Business name', s.name, 'Product or service', p.name, 'Price', p.price, 'Phone number', s.phone, 'True facts about it', p.facts,
      'Who buys it?', coalesce(r->>'buyers', ''), 'Headline', coalesce(r->>'headline', ''), 'Language', coalesce(r->>'language', s.post_language),
      'Mood', coalesce(r->>'mood', 'Casual and funny'), 'Size', t.size, 'Design style', coalesce(r->>'style', t.style),
      'Your own rules', left(concat_ws(E'\n', nullif(coalesce(r->>'wish', ''), ''), nullif(coalesce(r->>'change', ''), ''), nullif(s.rules, '')), 500));
  end if;
  return jsonb_build_object('ok', true, 'job', j.id, 'kind', j.kind, 'shop', s.id, 'form', f, 'files', files,
    'save_to', s.id || '/' || t.id || '/' || j.id,
    'memory', coalesce((select jsonb_agg(m.item order by m.id) from (select id, item from public.lami_memory where shop_id = s.id and kind = case j.kind when 'video' then 'video' else 'picture' end order by id desc limit 10) m), '[]'));
end $$;

create or replace function public.lami_step(p_job uuid, p_step text)
returns void language sql security definer set search_path to 'public' as $$
  update public.lami_jobs set step = p_step, step_at = now() where id = p_job and p_step in ('thinking', 'drawing', 'checking') and step in ('thinking', 'drawing', 'checking');
$$;

-- The result. p_result: {ok, path, problem, good, headline, caption, wrong[], notes[], tries, credits, cost_lkr, memory}
create or replace function public.lami_finish(p_job uuid, p_result jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
declare j public.lami_jobs; won boolean := coalesce((p_result->>'ok')::boolean, false) and nullif(p_result->>'path', '') is not null;
begin
  select * into j from public.lami_jobs where id = p_job for update;
  if j.id is null or j.step = 'done' then return; end if;
  -- A late answer after "took too long" is still welcome, unless a newer order is running for the same post.
  if j.step = 'failed' and (not won or exists (select 1 from public.lami_jobs x where x.post_id = j.post_id and x.created_at > j.created_at)) then return; end if;
  update public.lami_jobs set step = case when won then 'done' else 'failed' end, finished_at = now(), step_at = now(), result = p_result - 'memory',
    problem = case when won then null else left(coalesce(nullif(p_result->>'problem', ''), 'Something went wrong. Please try again.'), 400) end,
    tries = coalesce((p_result->>'tries')::int, 0), credits = coalesce((p_result->>'credits')::numeric, 0), cost_lkr = coalesce((p_result->>'cost_lkr')::numeric, 0)
   where id = j.id;
  if j.kind = 'video' then
    if won then
      update public.lami_posts set video_path = p_result->>'path', video_sure = coalesce((p_result->>'good')::boolean, false), video_notes = coalesce(p_result->'notes', '[]'), updated_at = now() where id = j.post_id;
    end if;
  elsif won then
    update public.lami_posts set status = 'ready', picture_path = p_result->>'path', headline = coalesce(p_result->>'headline', ''), caption = coalesce(p_result->>'caption', ''),
      sure = coalesce((p_result->>'good')::boolean, false), watch_words = coalesce(p_result->'wrong', '[]'), video_path = null, video_sure = false, video_notes = '[]',
      approved_at = null, day = null, updated_at = now() where id = j.post_id;
  else
    update public.lami_posts set status = case when picture_path is null then 'failed' else 'ready' end, updated_at = now() where id = j.post_id;
  end if;
  if won and jsonb_typeof(p_result->'memory') = 'object' then
    insert into public.lami_memory (shop_id, kind, item) values (j.shop_id, case j.kind when 'video' then 'video' else 'picture' end, p_result->'memory');
    delete from public.lami_memory m where m.shop_id = j.shop_id and m.id not in (select id from public.lami_memory where shop_id = j.shop_id and kind = m.kind order by id desc limit 10);
  end if;
end $$;

-- Orders that got lost (n8n was off, or it stopped half way) become "failed", so nobody waits for ever.
create or replace function public.lami_sweep(p_shop uuid)
returns int language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0;
begin
  for r in select id, step from public.lami_jobs where shop_id = p_shop and step not in ('done', 'failed')
     and ((step = 'waiting' and created_at < now() - interval '3 minutes') or created_at < now() - (case kind when 'video' then interval '35 minutes' else interval '25 minutes' end))
  loop
    perform public.lami_finish(r.id, jsonb_build_object('ok', false, 'problem', case r.step when 'waiting' then 'not_started' else 'too_slow' end));
    n := n + 1;
  end loop;
  return n;
end $$;

do $$ declare f text; begin
  foreach f in array array['lami_used(uuid, text)', 'lami_left(uuid)', 'lami_start(uuid, jsonb)', 'lami_claim(uuid)', 'lami_step(uuid, text)', 'lami_finish(uuid, jsonb)', 'lami_sweep(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Lami's own private folder for photos, pictures and videos. No browser access: the server checks the shop first.
insert into storage.buckets (id, name, public, file_size_limit) values ('lami-files', 'lami-files', false, 52428800) on conflict (id) do nothing;

commit;
