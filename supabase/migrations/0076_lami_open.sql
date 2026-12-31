-- 0076: Lami is open to everyone with a Retexia account, free for now, and is one of the Retexia products.
--   door            lami_settings 'door' {"open": true}: anybody signed in may enter. false = only people already on the list.
--   lami_access     guest = came in through the open door. blocked = stopped (the reason goes in note).
--   free_use        lami_settings 'free_use' {"per_day_lkr": 300}: what ALL guests together may cost in one day (Sri Lanka
--                   time). Counts pictures, videos and thinking at their real cost, and 25 rupees for every order still running.
--                   People on the list before (guest = false) are not part of it.
--   product         public.products 'lami' starts hidden; it goes live after the new website version is up:
--                     update public.products set status = 'live' where slug = 'lami';
-- To stop one person: update public.lami_access set blocked = true, note = 'why' where user_id = '...';
-- No price here: the owner decides it later. Safe to run again. Run after 0075.
begin;

alter table public.lami_access add column if not exists guest boolean not null default false;
alter table public.lami_access add column if not exists blocked boolean not null default false;

insert into public.lami_settings (key, value, note) values
  ('door', '{"open": true}', 'Open: anybody with a Retexia account may use Lami. Closed: only people already on the list.'),
  ('free_use', '{"per_day_lkr": 300}', 'What all guests together may cost in one day, in rupees. Then Lami says: come back tomorrow.')
on conflict (key) do nothing;

/* ------------------------------------------------------------------ door --- */

-- May this person use Lami? The first visit writes them on the list.
create or replace function public.lami_enter(p_user uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare stopped boolean;
begin
  select blocked into stopped from public.lami_access where user_id = p_user;
  if found then return not stopped; end if;
  if not coalesce((select (value->>'open')::boolean from public.lami_settings where key = 'door'), false) then return false; end if;
  insert into public.lami_access (user_id, guest, note) values (p_user, true, 'open door') on conflict (user_id) do nothing;
  return true;
end $$;

create or replace function public.lami_my_shop()
returns uuid language sql stable security definer set search_path to 'public' as $$
  select s.id from public.lami_shops s join public.lami_access a on a.user_id = s.owner_id and not a.blocked where s.owner_id = auth.uid();
$$;

/* -------------------------------------------------- one day for all guests --- */

-- Rupees left today for guests. A shop that was invited gets a big number: it is not part of the shared amount.
create or replace function public.lami_free_left(p_shop uuid)
returns numeric language plpgsql volatile security definer set search_path to 'public' as $$
declare today timestamptz := date_trunc('day', now() at time zone 'Asia/Colombo') at time zone 'Asia/Colombo'; spent numeric;
begin
  if not exists (select 1 from public.lami_shops s join public.lami_access a on a.user_id = s.owner_id where s.id = p_shop and a.guest) then return 1000000; end if;
  perform pg_advisory_xact_lock(hashtext('lami_free_use')); -- two shops at the same second are counted one after the other
  select coalesce(sum(x.lkr), 0) into spent from (
    select case when j.step in ('done', 'failed') then coalesce((j.result->>'cost_lkr')::numeric, 0) else 25 end as lkr
      from public.lami_jobs j join public.lami_shops s on s.id = j.shop_id join public.lami_access a on a.user_id = s.owner_id and a.guest where j.created_at >= today
    union all
    select coalesce(t.cost_lkr, 0) from public.lami_thoughts t join public.lami_shops s on s.id = t.shop_id join public.lami_access a on a.user_id = s.owner_id and a.guest where t.at >= today) x;
  return greatest(0, coalesce((select (value->>'per_day_lkr')::numeric from public.lami_settings where key = 'free_use'), 300) - spent);
end $$;

/* ---------------------------------- start an order (0073 + the two checks) --- */

create or replace function public.lami_start(p_user uuid, p_order jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  shop public.lami_shops; prod public.lami_products; post public.lami_posts; job public.lami_jobs;
  k text := p_order->>'kind'; c uuid := (p_order->>'click')::uuid; lim int; failed int;
begin
  select s.* into shop from public.lami_shops s join public.lami_access a on a.user_id = s.owner_id and not a.blocked where s.owner_id = p_user for update of s;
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

  -- All free shops together have one daily amount, so strangers can't empty the picture credits.
  if public.lami_free_left(shop.id) < (case when k = 'video' then 45 else 25 end) then return jsonb_build_object('ok', false, 'reason', 'full_today'); end if;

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

do $$
declare f text;
begin
  foreach f in array array['lami_enter(uuid)', 'lami_free_left(uuid)', 'lami_start(uuid, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

/* ----------------------------------------------- one of the Retexia products --- */

insert into public.products (slug, code, name, short_name, tagline, description, icon, color_light, color_dark, color_soft_light, color_soft_dark, status, page_slug, panel_url, panel_live, pay_online, sort_order)
values ('lami', 'LAM', 'Retexia Lami', 'Lami', 'Your virtual social media manager',
  'Lami makes the posts for your shop. Send a product photo, pick a design and answer a few questions: he makes a finished poster in Sinhala or English with your own price and phone number, writes the caption, and plans the week with you. Free for every Retexia account for now.',
  'wand-sparkles', '#2a68d9', '#7aaeff', '#e3ecfb', '#14233f', 'hidden', 'lami', 'https://lami.retexia.com', true, false, 2)
on conflict (slug) do update set name = excluded.name, short_name = excluded.short_name, tagline = excluded.tagline, description = excluded.description, icon = excluded.icon,
  color_light = excluded.color_light, color_dark = excluded.color_dark, color_soft_light = excluded.color_soft_light, color_soft_dark = excluded.color_soft_dark,
  page_slug = excluded.page_slug, panel_url = excluded.panel_url, panel_live = excluded.panel_live, updated_at = now();

insert into public.product_features (id, product_id, icon, title, description, sort_order)
select md5('retexia:feature:lami:' || f.n)::uuid, p.id, f.icon, f.title, f.description, f.n
  from public.products p join (values
    (1, 'wand-sparkles', 'Finished posters', 'Your own product photo, your price and your phone number on one ready poster, in Sinhala or English.'),
    (2, 'tags', 'Designs for your business', 'Food, fashion, classes, salons and more. See real examples, pick the design you like, and get posts in that look.'),
    (3, 'shield-check', 'Checked before you see it', 'Lami reads the words on the picture again and tells you when something may be wrong. You always say the last yes.'),
    (4, 'calendar-days', 'A plan for the week', 'Ideas for offers, tips and Sri Lankan special days, on one calendar.'),
    (5, 'share-2', 'Short videos', 'Turn a tall post into a short moving video for stories and reels.'),
    (6, 'message-circle-reply', 'Comments, messages and orders', 'Lami can answer comments, WhatsApp, Messenger and Instagram, and write down the orders. This part opens after Meta approves our app.')
  ) as f (n, icon, title, description) on true where p.slug = 'lami'
on conflict (id) do update set icon = excluded.icon, title = excluded.title, description = excluded.description, sort_order = excluded.sort_order;

insert into public.pages (id, slug, title, seo_title, seo_description, product_id, is_published, show_in_sitemap)
select md5('retexia:page:lami')::uuid, 'lami', 'Retexia Lami', 'Retexia Lami · Your virtual social media manager',
  'Free for now: Lami makes Sinhala and English social media posts for Sri Lankan shops from one product photo, with your own price and phone number.', p.id, true, true
  from public.products p where p.slug = 'lami'
on conflict (slug) do update set title = excluded.title, seo_title = excluded.seo_title, seo_description = excluded.seo_description, product_id = excluded.product_id, updated_at = now();

insert into public.page_sections (id, page_id, type, anchor, eyebrow, title, highlight, subtitle, background, content, is_visible, sort_order)
select md5('retexia:section:lami:' || s.n)::uuid, g.id, s.type, s.anchor, s.eyebrow, s.title, s.highlight, s.subtitle, s.background, s.content::jsonb, true, s.n
  from public.pages g join (values
    (1, 'hero', null, 'Retexia Lami · Free for now', 'Your social media posts, made by Lami', 'made by Lami', 'Free for now. Send one product photo. Lami makes a finished poster in Sinhala or English, with your price and your phone number, and plans your week.', 'surface',
      '{"visual":"none","show_halo":true,"primary_cta":{"href":"/signup?next=https%3A%2F%2Flami.retexia.com","label":"Start free"},"secondary_cta":{"href":"#how","label":"How it works"}}'),
    (2, 'features', 'features', 'What you get', 'A social media manager for a small shop', 'small shop', null, 'surface', '{"source":"product","columns":2}'),
    (3, 'steps', 'how', 'How it works', 'Your first post in a few minutes', 'a few minutes', null, 'sunk',
      '{"items":[{"icon":"message-circle","title":"Tell him about your shop","text":"What you sell, who buys it, delivery and opening hours."},{"icon":"tags","title":"Pick a design","text":"Real examples for your kind of business."},{"icon":"package-plus","title":"Add a product","text":"One clear photo, the price and the real details."},{"icon":"badge-check","title":"Say yes","text":"Check the post, change it if you want, then download it."}]}'),
    (4, 'faq', 'faq', 'Questions', 'Questions about Lami', 'Lami', null, 'surface', '{"product_slug":"lami"}'),
    (5, 'cta', null, null, 'Try Lami with one of your products', 'one of your products', 'Create a Retexia account and make your first post. No card needed.', 'sunk',
      '{"primary_cta":{"href":"/signup?next=https%3A%2F%2Flami.retexia.com","label":"Start free"},"secondary_cta":{"href":"/contact","label":"Talk to us"}}')
  ) as s (n, type, anchor, eyebrow, title, highlight, subtitle, background, content) on true where g.slug = 'lami'
on conflict (id) do update set type = excluded.type, anchor = excluded.anchor, eyebrow = excluded.eyebrow, title = excluded.title, highlight = excluded.highlight,
  subtitle = excluded.subtitle, background = excluded.background, content = excluded.content, sort_order = excluded.sort_order, updated_at = now();

insert into public.faqs (id, product_id, question, answer, is_visible, sort_order)
select md5('retexia:faq:lami:' || f.n)::uuid, p.id, f.q, f.a, true, f.n
  from public.products p join (values
    (1, 'Is Lami really free?', 'Yes, for now. There is nothing to pay and we don''t ask for a card. One shop can make up to 30 posts, 10 redos and 2 short videos a month. All free shops share a daily amount, so on a very busy day Lami may ask you to come back tomorrow. We will set a price later, and nothing is charged by itself.'),
    (2, 'Can Lami post to my page and answer my customers now?', 'Not yet. Today you can make posts, download them and plan your week. Posting for you, and answering comments and messages, opens after Meta approves our app.'),
    (3, 'Which languages can the posts be in?', 'Sinhala and English. Lami himself also speaks both: change the language with one tap.'),
    (4, 'What happens to my photos and details?', 'They are saved in your own shop, and other shops can''t see them. To make a post, Lami sends the product photo and the details you typed to the AI services that draw and write it (kie.ai and OpenAI). To delete your data, see [Data deletion](/data-deletion).')
  ) as f (n, q, a) on true where p.slug = 'lami'
on conflict (id) do update set question = excluded.question, answer = excluded.answer, sort_order = excluded.sort_order, updated_at = now();

commit;
