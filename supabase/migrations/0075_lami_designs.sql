-- 0075: Lami asks about the business first (setup questions) and draws the picked design.
--   lami_profiles   the answers: kind of business, goal, buyers, details, brand colours, and the 1 or 2 designs the owner picked
--   lami_claim      also gives n8n "More": what the shop told us, for the detailed designs
-- Only a new lami_ table and one lami_ function. Nothing is deleted. Re-runnable.
begin;

create table if not exists public.lami_profiles (
  shop_id uuid primary key references public.lami_shops (id) on delete cascade,
  kind text not null default 'other' check (kind in ('food', 'classes', 'shop', 'beauty', 'fashion', 'services', 'travel', 'maker', 'other')),
  goal text not null default '' check (char_length(goal) <= 40),
  buyers jsonb not null default '[]' check (jsonb_typeof(buyers) = 'array' and jsonb_array_length(buyers) <= 8),
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 12000),
  colours jsonb not null default '[]' check (jsonb_typeof(colours) = 'array' and jsonb_array_length(colours) <= 2),
  designs jsonb not null default '[]' check (jsonb_typeof(designs) = 'array' and jsonb_array_length(designs) <= 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lami_profiles enable row level security;
revoke all on public.lami_profiles from anon, authenticated;
grant all on public.lami_profiles to service_role;
grant select on public.lami_profiles to authenticated;
drop policy if exists "lami own" on public.lami_profiles;
create policy "lami own" on public.lami_profiles for select to authenticated using (shop_id = (select public.lami_my_shop()));

-- Same as 0073, plus "More" (written by the website with the order).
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
      'More', case when jsonb_typeof(r->'more') = 'object' then r->'more' else '{}'::jsonb end,
      'Your own rules', left(concat_ws(E'\n', nullif(coalesce(r->>'wish', ''), ''), nullif(coalesce(r->>'change', ''), ''), nullif(s.rules, '')), 500));
  end if;
  return jsonb_build_object('ok', true, 'job', j.id, 'kind', j.kind, 'shop', s.id, 'form', f, 'files', files,
    'save_to', s.id || '/' || t.id || '/' || j.id,
    'memory', coalesce((select jsonb_agg(m.item order by m.id) from (select id, item from public.lami_memory where shop_id = s.id and kind = case j.kind when 'video' then 'video' else 'picture' end order by id desc limit 10) m), '[]'));
end $$;
revoke all on function public.lami_claim(uuid) from public, anon, authenticated;
grant execute on function public.lami_claim(uuid) to service_role;

commit;
