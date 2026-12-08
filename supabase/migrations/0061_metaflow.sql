-- =====================================================================
-- 0061: Retexia MetaFlow (metaflow.retexia.com): Feeder's tools for any
-- business, with the business's own products.
--
--   * One engine, two brands. metaflow.retexia.com is the same panel, the
--     same n8n workflows and the same gateway as feeder.retexia.com. What
--     differs:
--       - products: a MetaFlow customer adds their own (name, price,
--         delivery, item code, ad text, descriptions, photo, how to use,
--         FAQs). Feeder's shared list is never shown to them, and their
--         products are never shown to anyone else;
--       - the courier file: they choose its columns and headers
--         (feeder.customers.bulk_columns). Feeder's format doesn't change;
--       - the brand (name, colour) and the name "Lingo" for Lingo Feeder.
--   * public.products 'metaflow' with the same packages as Feeder (All
--     tools, Bulk create, Autopublish, Auto comment, Lingo, Scale), each
--     free for 14 days, no payment step (pay_online off), as Feeder (0060).
--     It starts hidden.
--   * feeder.customers.spaces: the panels the account uses ('feeder',
--     'metaflow'). Feeder's shared products are only for 'feeder'.
--   * feeder.products.owner_id / lingo_feeder.products.owner_id: a
--     customer's own product (IDs from 1,000,000; Feeder's stay below).
--     feeder.products.sku = their item code in the courier file.
--   * lingo_feeder.products.ad_text: the product's ad text (Autopublish
--     {details}; empty = the full description, as before).
--   * lingo_feeder.catalog(): Feeder's products for Feeder accounts, and
--     a customer's own products for that customer.
--   * feeder.save_own_product() / feeder.remove_own_product(): the panel
--     saves one product in one go (service role only).
--   * feeder.tool_plan(): MetaFlow plans open the tools too (jobs).
--
-- Then: add metaflow.retexia.com to the panels Vercel project (DNS:
-- CNAME metaflow → cname.vercel-dns.com). When it opens:
--   update public.products set status = 'live' where slug = 'metaflow';
-- Safe to run again. Run after 0060.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. The product (hidden until metaflow.retexia.com is live)
-- ---------------------------------------------------------------------
insert into public.products (
  slug, code, name, short_name, tagline, description, icon,
  color_light, color_dark, color_soft_light, color_soft_dark,
  status, page_slug, panel_url, panel_live, sort_order
) values (
  'metaflow', 'MFL', 'Retexia MetaFlow', 'MetaFlow',
  'Your products, your ads, your orders. One flow.',
  'MetaFlow runs your Facebook, Instagram, TikTok and WhatsApp selling: ads launched in one click, every comment answered, WhatsApp customers served day and night, budget moved to the ads that sell, and one courier file from every lead, in your own format. For any business that sells online, with your own products.',
  'workflow', '#1f5fd6', '#7fb0ff', '#e2ecfc', '#14233f',
  'hidden', 'metaflow', 'https://metaflow.retexia.com', true, 6
)
on conflict (slug) do update set
  code = excluded.code, name = excluded.name, short_name = excluded.short_name,
  tagline = excluded.tagline, description = excluded.description, icon = excluded.icon,
  color_light = excluded.color_light, color_dark = excluded.color_dark,
  color_soft_light = excluded.color_soft_light, color_soft_dark = excluded.color_soft_dark,
  page_slug = excluded.page_slug, panel_url = excluded.panel_url, panel_live = excluded.panel_live;

-- No payment step for now (the team follows up after the trial), as Feeder.
update public.products set pay_online = false, updated_at = now() where slug = 'metaflow' and pay_online;

insert into public.product_features (id, product_id, icon, title, description, sort_order)
select md5('retexia:feature:metaflow:' || f.n)::uuid, p.id, f.icon, f.title, f.description, f.n
  from public.products p
  join (values
    (1, 'package-plus', 'Your own products', 'Add what you sell: price, delivery, photo, ad text, how to use and questions. Every tool works from this one list.'),
    (2, 'megaphone', 'Ads in one click', 'Drop your videos or images and press Launch: campaign, ad sets, ads and lead form on Facebook, Instagram and TikTok.'),
    (3, 'message-circle', 'Sells on WhatsApp', 'Lingo answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order.'),
    (4, 'message-circle-reply', 'Every comment answered', 'Replies to comments on your ads and posts within a minute, and hides phone numbers, links and bad words.'),
    (5, 'trending-up', 'Budget to what sells', 'Scale watches your cost per lead every hour, gives the winners more and stops what only spends.'),
    (6, 'file-spreadsheet', 'Your courier file, your way', 'Facebook, TikTok and CRM leads become one courier file with the columns and headings your courier wants.')
  ) as f (n, icon, title, description) on true
 where p.slug = 'metaflow'
on conflict (id) do update set icon = excluded.icon, title = excluded.title, description = excluded.description, sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 2. Packages: the same tools and prices as Feeder, 14 days free
-- ---------------------------------------------------------------------
insert into public.packages (product_id, slug, name, tagline, description, price_monthly, price_yearly, setup_fee, badge, is_featured, cta_label, fine_print, includes, trial_days, trial_price, is_active, is_visible, sort_order)
select p.id, v.slug, v.name, v.tagline, v.description, v.monthly, v.yearly, 0, '14 days free', v.featured, 'Start the 14-day free trial', v.fine_print, v.includes, 14, 0, true, true, v.sort_order
  from public.products p
  join (values
    ('all-tools', 'All tools', 'Bulk create, Autopublish, Auto comment, Lingo and Scale together',
     'Every MetaFlow tool in one plan: launch your ads in one click, answer every comment, let Lingo sell on WhatsApp, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file in your own format. LKR 18,000 a month separately.',
     10900.00, 109000.00, true,
     'Free for 14 days, no payment now. Then LKR 10,900 a month. During the trial: 2,000 Lingo AI replies and 500 Auto comment AI answers.',
     array['bulk-import-v2', 'autopublish', 'auto-comment', 'lingo-feeder', 'scale']::text[], 0),
    ('bulk-import-v2', 'Bulk create', 'Facebook, TikTok and your CRM sheets → one courier file, in your format',
     'Upload Facebook and TikTok lead files, add your CRM Google Sheets or pick your Instant Forms. MetaFlow reads the columns whatever they are called, matches every order to your products by your form names, checks every lead, and gives you one courier CSV with the columns and headings you chose. Anything it can''t match exactly is shown to you instead of guessed.',
     1900.00, 19000.00, false, 'Free for 14 days, no payment now. Then LKR 1,900 a month.', '{}'::text[], 1),
    ('autopublish', 'Autopublish', 'Your product ads on Facebook, Instagram and TikTok in one click',
     'Drop your videos or images, pick a product and a template, check the preview and press Launch. MetaFlow builds the campaign, ad sets, ads and the lead form with your product''s own ad text, named after its form name, so every lead lands on the right product in Bulk create.',
     3400.00, 34000.00, false, 'Free for 14 days, no payment now. Then LKR 3,400 a month.', '{}'::text[], 2),
    ('auto-comment', 'Auto comment', 'Replies to the comments on your ads and posts, and hides the bad ones',
     'Every comment on your Facebook ads and Page posts gets a reply within a minute: answers from your own products (price, delivery, how to use), a private message with the details, the Page''s first comment on every new ad, and phone numbers, links and bad words hidden.',
     2900.00, 29000.00, false, 'Free for 14 days, no payment now. Then LKR 2,900 a month. Auto comment includes 1,200 AI answers a month; after that your backup replies answer until the 1st.', '{}'::text[], 3),
    ('lingo-feeder', 'Lingo', 'Lingo answers your WhatsApp ad customers and takes their orders, day and night',
     'Customers who tap your Click-to-WhatsApp ads meet Lingo on your own WhatsApp number: she sends your product''s photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call.',
     5900.00, 59000.00, false, 'Free for 14 days, no payment now. Then LKR 5,900 a month.', '{}'::text[], 4),
    ('scale', 'Scale', 'Lower cost per lead, more sales: winners get more budget, losers stop',
     'Scale watches your Facebook and Instagram ads every hour against your target cost per lead. It raises the budget of the ad sets that bring cheap leads, lowers or pauses the ones that only spend, duplicates winning ads, shows your best hours, ages, regions and placements, and tells you every morning what to do. Suggest mode or Auto mode, with Undo.',
     3900.00, 39000.00, false, 'Free for 14 days, no payment now. Then LKR 3,900 a month.', '{}'::text[], 5)
  ) as v (slug, name, tagline, description, monthly, yearly, featured, fine_print, includes, sort_order) on true
 where p.slug = 'metaflow'
on conflict (product_id, slug) do update set
  name = excluded.name, tagline = excluded.tagline, description = excluded.description,
  price_monthly = excluded.price_monthly, price_yearly = excluded.price_yearly, setup_fee = 0,
  badge = excluded.badge, is_featured = excluded.is_featured, cta_label = excluded.cta_label,
  fine_print = excluded.fine_print, includes = excluded.includes, trial_days = 14, trial_price = 0,
  is_active = true, is_visible = true, sort_order = excluded.sort_order, updated_at = now();

delete from public.package_features
 where package_id in (select k.id from public.packages k join public.products p on p.id = k.product_id where p.slug = 'metaflow');
insert into public.package_features (package_id, label, sort_order)
select k.id, f.label, f.n
  from public.packages k
  join public.products p on p.id = k.product_id and p.slug = 'metaflow'
  join (values
    ('all-tools', 1, 'Your own products: one list for every tool'),
    ('all-tools', 2, 'Bulk create: one courier file in your own format'),
    ('all-tools', 3, 'Autopublish: launch on several ad accounts at once'),
    ('all-tools', 4, 'Auto comment: answers every comment, 1,200 AI answers a month'),
    ('all-tools', 5, 'Lingo: sells on WhatsApp day and night'),
    ('all-tools', 6, 'Scale: more budget for winning ads, losers paused, best hours'),
    ('all-tools', 7, 'LKR 7,100 a month less than buying them one by one'),
    ('bulk-import-v2', 1, 'Facebook lead files (.xls, .csv) and TikTok lead files (.xlsx, .csv)'),
    ('bulk-import-v2', 2, 'Instant Form leads read straight from Facebook, only new ones each time'),
    ('bulk-import-v2', 3, 'CRM Google Sheets by view link, saved to your account'),
    ('bulk-import-v2', 4, 'Your products and form names: every lead lands on the right product'),
    ('bulk-import-v2', 5, 'Your own columns and headings: name, phone, product, SKU, COD total, date…'),
    ('bulk-import-v2', 6, 'Never guesses: anything unclear is shown before a file is made'),
    ('autopublish', 1, 'Facebook, Instagram and TikTok ads from 1–10 videos or images'),
    ('autopublish', 2, 'Each product''s own ad text, price and lead form'),
    ('autopublish', 3, 'Templates: one ad set, an ad set per creative, per audience, evergreen campaigns and more'),
    ('autopublish', 4, 'A preview of exactly what will be made, with the total daily budget'),
    ('autopublish', 5, 'Checks before anything is created; everything starts paused'),
    ('autopublish', 6, 'Review watched for you: plain reasons and Fix & resubmit'),
    ('auto-comment', 1, 'Replies to comments on your Facebook ads and Page posts within a minute'),
    ('auto-comment', 2, 'Answers from your own products: price, delivery, how to use'),
    ('auto-comment', 3, 'A private message to every commenter with the details'),
    ('auto-comment', 4, 'The Page''s first comment on every new ad or post'),
    ('auto-comment', 5, 'Hides phone numbers, links and words you choose'),
    ('auto-comment', 6, 'Everything it did, comment by comment'),
    ('lingo-feeder', 1, 'Lingo answers on your own WhatsApp number (official WhatsApp Cloud API), day and night'),
    ('lingo-feeder', 2, 'Finds the product from the ad, sends your photo and details, then greets the customer by name'),
    ('lingo-feeder', 3, 'Speaks like a real Sri Lankan: Sinhala, Singlish or English, typed, voice notes and photos'),
    ('lingo-feeder', 4, 'Takes the order with buttons: quantity, name, address, phone, confirm'),
    ('lingo-feeder', 5, 'Every chat has a status: ordered, asking, stopped replying, call them…'),
    ('lingo-feeder', 6, 'Orders download as your courier file, in your format'),
    ('scale', 1, 'Your cost per lead against your target, every hour'),
    ('scale', 2, 'More budget for winners, less for losers, pauses what only spends'),
    ('scale', 3, 'Duplicates winning ads into a fresh ad set'),
    ('scale', 4, 'Best hours, days, ages, regions and placements'),
    ('scale', 5, 'Cost per WhatsApp order with Lingo'),
    ('scale', 6, 'A short plan every morning; Suggest or Auto mode, with Undo')
  ) as f (pkg, n, label) on f.pkg = k.slug;

-- ---------------------------------------------------------------------
-- 3. Request form (the same three questions as Feeder's, plus the business)
-- ---------------------------------------------------------------------
insert into public.forms (slug, product_id, title, description, submit_label, success_title, success_message)
select 'metaflow-onboarding', p.id, 'Start MetaFlow',
  'A few details so we can open your 14 free days.',
  'Start my free trial', 'Your trial is open',
  'Thank you. Open metaflow.retexia.com and add your products to start.'
  from public.products p where p.slug = 'metaflow'
on conflict (slug) do update set
  product_id = excluded.product_id, title = excluded.title, description = excluded.description,
  submit_label = excluded.submit_label, success_title = excluded.success_title, success_message = excluded.success_message;

update public.products
   set onboarding_form_id = (select id from public.forms where slug = 'metaflow-onboarding')
 where slug = 'metaflow';

insert into public.form_steps (id, form_id, step_number, title, description, sort_order)
select md5('retexia:form:metaflow-onboarding:step:1')::uuid, f.id, 1, 'About you', 'How we reach you.', 1
  from public.forms f where f.slug = 'metaflow-onboarding'
on conflict (id) do update set title = excluded.title, description = excluded.description, step_number = excluded.step_number, sort_order = excluded.sort_order;

insert into public.form_fields (id, step_id, form_id, key, label, type, placeholder, help_text, options, required, min, max, show_if, width, prefill_from, sort_order)
select md5('retexia:form:metaflow-onboarding:field:' || v.key)::uuid,
       md5('retexia:form:metaflow-onboarding:step:1')::uuid,
       f.id, v.key, v.label, v.type, v.placeholder, v.help_text, '[]'::jsonb, v.required, v.min, v.max, null, v.width, v.prefill_from, v.sort_order
  from public.forms f
  join (values
    ('full_name', 'Full name', 'text', null, null, true, 2, 120, 'half', 'profile.full_name', 1),
    ('phone_number', 'WhatsApp number', 'phone', '+94 77 123 4567', 'We message you here about your trial.', true, null, null, 'half', 'profile.whatsapp', 2),
    ('business_name', 'Business name', 'text', 'Your shop or brand', null, true, 2, 120, 'full', 'profile.business_name', 3),
    ('what_you_sell', 'What do you sell?', 'textarea', 'e.g. skin care, phone accessories, kids'' toys', null, false, null, 500, 'full', null, 4)
  ) as v (key, label, type, placeholder, help_text, required, min, max, width, prefill_from, sort_order) on true
 where f.slug = 'metaflow-onboarding'
on conflict (id) do update set
  step_id = excluded.step_id, key = excluded.key, label = excluded.label, type = excluded.type,
  placeholder = excluded.placeholder, help_text = excluded.help_text, required = excluded.required,
  min = excluded.min, max = excluded.max, width = excluded.width, prefill_from = excluded.prefill_from,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 4. FAQs and the page (retexia.com/metaflow)
-- ---------------------------------------------------------------------
insert into public.faqs (id, product_id, question, answer, sort_order)
select md5('retexia:faq:metaflow:' || v.n)::uuid, p.id, v.question, v.answer, v.n
  from public.products p
  join (values
    (1, 'What can I sell with MetaFlow?', 'Anything you sell online with cash on delivery: clothes, cosmetics, electronics, toys, health products and more. You add your own products, with your prices, photos and ad texts.'),
    (2, 'How is MetaFlow different from Feeder?', 'Feeder is for Feeder resellers and uses Feeder''s product list. MetaFlow has the same tools for any business: you add your own products and choose the columns of your courier file.'),
    (3, 'Is it really free for 14 days?', 'Yes. Every package is free for 14 days, with nothing to pay now. Before the trial ends we message you about continuing.'),
    (4, 'Can I use my courier''s file format?', 'Yes. In Bulk create you choose the columns, their order and their headings (name, address, phones, product, SKU, price, quantity, delivery, COD total, date or a fixed value), and every file comes out that way.'),
    (5, 'Which accounts do I need?', 'A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for Lingo. You connect them once under Connections.')
  ) as v (n, question, answer) on true
 where p.slug = 'metaflow'
on conflict (id) do update set question = excluded.question, answer = excluded.answer, sort_order = excluded.sort_order;

insert into public.pages (slug, title, seo_title, seo_description, product_id, is_published)
select 'metaflow', 'Retexia MetaFlow', 'Retexia MetaFlow · Your products, your ads, your orders. One flow.',
       'Ads in one click, every comment answered, WhatsApp orders day and night, budget moved to what sells, and one courier file in your format. Free for 14 days.', p.id, true
  from public.products p where p.slug = 'metaflow'
on conflict (slug) do update set
  title = excluded.title, seo_title = excluded.seo_title, seo_description = excluded.seo_description,
  product_id = excluded.product_id;

insert into public.page_sections (id, page_id, type, anchor, background, eyebrow, title, highlight, subtitle, content, sort_order)
select md5('retexia:section:metaflow:' || v.n)::uuid,
       (select id from public.pages where slug = 'metaflow'),
       v.type, v.anchor, v.background, v.eyebrow, v.title, v.highlight, v.subtitle, v.content::jsonb, v.n
  from (values
    (1, 'hero', null, 'surface', 'Retexia MetaFlow', 'Your products, your ads, your orders. One flow.', 'One flow.',
        'Launch your ads in one click, answer every comment, sell on WhatsApp day and night, move your budget to what sells, and get one courier file in your own format.',
        '{"size": "large", "primary_cta": {"label": "Start 14 days free", "href": "#pricing"}, "secondary_cta": {"label": "Talk to us", "href": "/contact"}, "visual": "none", "show_halo": true}'),
    (2, 'features', 'features', 'surface', 'What you get', 'Everything between your ad and your courier', 'your courier', null,
        '{"source": "product", "columns": 3, "product_slug": "metaflow"}'),
    (3, 'steps', 'setup', 'sunk', 'How it works', 'Selling in three steps', 'three steps', null,
        '{"items": [{"icon": "package-plus", "title": "Add your products", "text": "Name, price, photo, ad text and your lead form names."}, {"icon": "cable", "title": "Connect your accounts", "text": "Your Facebook Page, ad account and WhatsApp number, once."}, {"icon": "circle-check", "title": "Let it run", "text": "Ads, comments, WhatsApp orders and courier files, every day."}]}'),
    (4, 'pricing', 'pricing', 'surface', 'Pricing', 'Every tool free for 14 days', '14 days', 'Pick one tool or all of them. Nothing to pay now.',
        '{"product_slug": "metaflow", "show_yearly_toggle": true}'),
    (5, 'faq', 'faq', 'sunk', 'Questions', 'Good to know', 'know', null,
        '{"product_slug": "metaflow"}'),
    (6, 'cta', null, 'surface', null, 'Ready when you are', 'you are', 'Start your 14 free days and add your first product today.',
        '{"primary_cta": {"label": "Choose a plan", "href": "#pricing"}, "secondary_cta": {"label": "Talk to us", "href": "/contact"}}')
  ) as v (n, type, anchor, background, eyebrow, title, highlight, subtitle, content)
on conflict (id) do update set
  type = excluded.type, anchor = excluded.anchor, background = excluded.background, eyebrow = excluded.eyebrow,
  title = excluded.title, highlight = excluded.highlight, subtitle = excluded.subtitle,
  content = excluded.content, sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 5. Spaces and courier columns on the customer
-- ---------------------------------------------------------------------
alter table feeder.customers add column if not exists spaces text[] not null default '{feeder}';
alter table feeder.customers add column if not exists bulk_columns jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'customers_spaces_check' and conrelid = 'feeder.customers'::regclass) then
    alter table feeder.customers add constraint customers_spaces_check
      check (cardinality(spaces) between 1 and 2 and spaces <@ array['feeder', 'metaflow']::text[]);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'customers_bulk_columns_check' and conrelid = 'feeder.customers'::regclass) then
    alter table feeder.customers add constraint customers_bulk_columns_check
      check (bulk_columns is null or (jsonb_typeof(bulk_columns) = 'array' and jsonb_array_length(bulk_columns) between 1 and 30));
  end if;
end $$;
comment on column feeder.customers.spaces is 'The panels this account uses: feeder (feeder.retexia.com, Feeder''s shared products) and/or metaflow (metaflow.retexia.com, own products only).';
comment on column feeder.customers.bulk_columns is 'MetaFlow: the courier file''s columns, in order: [{"header": "Customer name", "source": "name"}, …]. Empty = the standard name,address,tp_1,tp_2,price,qty,item_code,delivery.';

-- ---------------------------------------------------------------------
-- 6. Own products
-- ---------------------------------------------------------------------
create sequence if not exists feeder.own_product_id start 1000000 minvalue 1000000;

alter table feeder.products add column if not exists owner_id uuid references auth.users (id) on delete cascade;
alter table feeder.products add column if not exists sku text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_owner_range' and conrelid = 'feeder.products'::regclass) then
    alter table feeder.products add constraint products_owner_range check ((owner_id is null) = (product_id < 1000000));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_sku_check' and conrelid = 'feeder.products'::regclass) then
    alter table feeder.products add constraint products_sku_check check (sku is null or char_length(btrim(sku)) between 1 and 60);
  end if;
end $$;
create index if not exists products_owner_idx on feeder.products (owner_id) where owner_id is not null;
create unique index if not exists products_owner_name_key on feeder.products (owner_id, lower(btrim(product_name))) where owner_id is not null and active;
create unique index if not exists products_owner_sku_key on feeder.products (owner_id, lower(btrim(sku))) where owner_id is not null and sku is not null and active;
comment on column feeder.products.owner_id is 'Empty = Feeder''s shared product. Set = a MetaFlow customer''s own product (only they see it; IDs from 1,000,000).';
comment on column feeder.products.sku is 'Own products: the customer''s item code in the courier file (empty = the product ID).';

alter table lingo_feeder.products add column if not exists owner_id uuid references auth.users (id) on delete cascade;
alter table lingo_feeder.products add column if not exists ad_text text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_owner_range' and conrelid = 'lingo_feeder.products'::regclass) then
    alter table lingo_feeder.products add constraint products_owner_range check ((owner_id is null) = (product_id < 1000000));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_ad_text_check' and conrelid = 'lingo_feeder.products'::regclass) then
    alter table lingo_feeder.products add constraint products_ad_text_check check (ad_text is null or char_length(ad_text) <= 3000);
  end if;
end $$;
create index if not exists products_owner_idx on lingo_feeder.products (owner_id) where owner_id is not null;
comment on column lingo_feeder.products.owner_id is 'Empty = Feeder''s shared catalogue. Set = a MetaFlow customer''s own product (same ID as feeder.products).';
comment on column lingo_feeder.products.ad_text is 'The product''s ad text (Autopublish {details}). Empty = the full description.';

-- Nobody reads another customer's products.
drop policy if exists catalogue_read on feeder.products;
create policy catalogue_read on feeder.products for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()) or (select public.is_privileged()));
drop policy if exists everyone_read on lingo_feeder.products;
create policy everyone_read on lingo_feeder.products for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()) or (select public.is_privileged()));

-- Feeder's shared products: for accounts on feeder.retexia.com (and accounts not set up yet).
create or replace function feeder.shared_catalog(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select 'feeder' = any (c.spaces) from feeder.customers c where c.user_id = p_user), true);
$$;
revoke execute on function feeder.shared_catalog(uuid) from public, anon, authenticated;
grant execute on function feeder.shared_catalog(uuid) to service_role;

-- Every product as one seller sells it (0039), now only the products that seller may see
-- (Feeder's shared list on Feeder; their own products, not the removed ones).
create or replace function lingo_feeder.catalog(p_user uuid)
returns table (id int, name text, price numeric, delivery_fee numeric, total numeric, enabled boolean, own_price numeric,
               short_description text, long_description text, how_to_use text, precautions text, benefits text, ingredients text,
               aliases text, keywords text, picture_url text, faqs jsonb)
language sql stable security definer set search_path = lingo_feeder, public as $$
  select p.product_id, p.name, x.price, x.delivery_fee, (x.price + x.delivery_fee)::numeric(12, 2),
         (p.active and coalesce(fp.active, true) and coalesce(sp.enabled, true)), sp.price,
         p.short_description, p.long_description, p.how_to_use, p.precautions, p.benefits, p.ingredients,
         coalesce(p.aliases, '') || coalesce(', ' || nullif(array_to_string(fp.aliases, ', '), ''), ''), p.keywords, p.picture_url, p.faqs
    from lingo_feeder.products p
   cross join (select feeder.shared_catalog(p_user) as shared) s
    left join lingo_feeder.seller_products sp on sp.user_id = p_user and sp.product_id = p.product_id
    left join feeder.products fp on fp.product_id = p.product_id
    left join feeder.customer_products cp on cp.user_id = p_user and cp.product_id = p.product_id
   cross join lateral (select coalesce(sp.price, cp.price, nullif(fp.price, 0), p.price)::numeric(12, 2) as price,
                              coalesce(fp.delivery_fee, p.delivery_fee)::numeric(12, 2) as delivery_fee) x
   where (p.owner_id is null and s.shared) or (p.owner_id = p_user and p.active);
$$;

-- The account uses this panel (made on first use; Feeder accounts keep 'feeder').
create or replace function feeder.join_space(p_user uuid, p_space text, p_name text default null) returns text[]
language plpgsql security definer set search_path = '' as $$
declare v text[];
begin
  if p_space not in ('feeder', 'metaflow') then raise exception 'unknown space %', p_space using errcode = '22023'; end if;
  insert into feeder.customers (user_id, name, spaces) values (p_user, left(nullif(btrim(coalesce(p_name, '')), ''), 120), array[p_space])
  on conflict (user_id) do update
     set spaces = case when p_space = any (feeder.customers.spaces) then feeder.customers.spaces else feeder.customers.spaces || p_space end,
         updated_at = case when p_space = any (feeder.customers.spaces) then feeder.customers.updated_at else now() end
  returning spaces into v;
  return v;
end $$;

-- One product, saved in one go: feeder.products (name, price, delivery, item code), the customer's
-- form names (feeder.customer_products) and what Lingo, Auto comment and Autopublish know about it
-- (lingo_feeder.products). p = {product_id?, name, price, delivery_fee, sku, form_names[],
-- ad_text, short_description, long_description, how_to_use, precautions, benefits, ingredients,
-- aliases, keywords, picture_url, faqs[{q, a}]}. Returns {ok, product_id} or {ok: false, error, detail}.
create or replace function feeder.save_own_product(p_user uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id int := nullif(p->>'product_id', '')::int;
  v_name text := btrim(coalesce(p->>'name', ''));
  v_price numeric := nullif(p->>'price', '')::numeric;
  v_fee numeric := coalesce(nullif(p->>'delivery_fee', '')::numeric, 0);
  v_sku text := nullif(btrim(coalesce(p->>'sku', '')), '');
  v_pic text := nullif(btrim(coalesce(p->>'picture_url', '')), '');
  v_faqs jsonb := case when jsonb_typeof(p->'faqs') = 'array' then p->'faqs' else '[]'::jsonb end;
  v_forms text[];
  v_clash text;
  t text := nullif(btrim(coalesce(p->>'short_description', '')), '');
begin
  if p_user is null then return jsonb_build_object('ok', false, 'error', 'user'); end if;
  if char_length(v_name) not between 1 and 200 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if v_price is null or v_price < 0 or v_price > 10000000 then return jsonb_build_object('ok', false, 'error', 'price'); end if;
  if v_fee < 0 or v_fee > 1000000 then return jsonb_build_object('ok', false, 'error', 'delivery_fee'); end if;
  if v_sku is not null and char_length(v_sku) > 60 then return jsonb_build_object('ok', false, 'error', 'sku'); end if;
  if v_pic is not null and v_pic !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'picture_url'); end if;
  if char_length(coalesce(p->>'long_description', '')) > 1024 then return jsonb_build_object('ok', false, 'error', 'long_description'); end if;

  -- Form names: trimmed, once each (any capitals), at most 30.
  select coalesce(array_agg(n order by o), '{}') into v_forms
    from (select distinct on (lower(btrim(x))) btrim(x) as n, o
            from jsonb_array_elements_text(case when jsonb_typeof(p->'form_names') = 'array' then p->'form_names' else '[]'::jsonb end) with ordinality as f (x, o)
           where btrim(x) <> '' and char_length(btrim(x)) <= 120
           order by lower(btrim(x)), o) d;
  if cardinality(v_forms) > 30 then return jsonb_build_object('ok', false, 'error', 'form_names_count'); end if;

  if v_id is not null and not exists (select 1 from feeder.products where product_id = v_id and owner_id = p_user and active) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if exists (select 1 from feeder.products where owner_id = p_user and active and product_id is distinct from v_id and lower(btrim(product_name)) = lower(v_name)) then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end if;
  if v_sku is not null and exists (select 1 from feeder.products where owner_id = p_user and active and product_id is distinct from v_id and lower(btrim(sku)) = lower(v_sku)) then
    return jsonb_build_object('ok', false, 'error', 'sku_taken');
  end if;
  -- One form name, one product (the same form can't mean two products).
  select u.f into v_clash
    from feeder.customer_products cp, unnest(cp.form_names) as u (f)
   where cp.user_id = p_user and cp.product_id is distinct from v_id and lower(u.f) in (select lower(w.x) from unnest(v_forms) as w (x))
   limit 1;
  if v_clash is not null then return jsonb_build_object('ok', false, 'error', 'form_name_taken', 'detail', v_clash); end if;

  perform feeder.join_space(p_user, 'metaflow');
  if v_id is null then
    if (select count(*) from feeder.products where owner_id = p_user and active) >= 500 then
      return jsonb_build_object('ok', false, 'error', 'too_many');
    end if;
    v_id := nextval('feeder.own_product_id');
    insert into feeder.products (product_id, product_name, price, delivery_fee, aliases, active, owner_id, sku)
    values (v_id, v_name, v_price, v_fee, '{}', true, p_user, v_sku);
  else
    update feeder.products set product_name = v_name, price = v_price, delivery_fee = v_fee, sku = v_sku, updated_at = now()
     where product_id = v_id and owner_id = p_user;
  end if;

  insert into feeder.customer_products (user_id, product_id, form_names, price) values (p_user, v_id, v_forms, null)
  on conflict (user_id, product_id) do update set form_names = excluded.form_names, price = null, updated_at = now();

  insert into lingo_feeder.products (product_id, owner_id, name, short_description, long_description, price, delivery_fee,
                                     ingredients, how_to_use, precautions, benefits, aliases, keywords, picture_url, faqs, ad_text, active)
  values (v_id, p_user, v_name, t, nullif(btrim(coalesce(p->>'long_description', '')), ''), v_price, v_fee,
          nullif(btrim(coalesce(p->>'ingredients', '')), ''), nullif(btrim(coalesce(p->>'how_to_use', '')), ''),
          nullif(btrim(coalesce(p->>'precautions', '')), ''), nullif(btrim(coalesce(p->>'benefits', '')), ''),
          nullif(btrim(coalesce(p->>'aliases', '')), ''), nullif(btrim(coalesce(p->>'keywords', '')), ''), v_pic,
          coalesce((select jsonb_agg(jsonb_build_object('q', left(btrim(e.f->>'q'), 300), 'a', left(btrim(e.f->>'a'), 600)))
                      from (select x as f from jsonb_array_elements(v_faqs) as q (x) limit 30) e
                     where jsonb_typeof(e.f) = 'object' and btrim(coalesce(e.f->>'q', '')) <> '' and btrim(coalesce(e.f->>'a', '')) <> ''), '[]'::jsonb),
          nullif(btrim(coalesce(p->>'ad_text', '')), ''), true)
  on conflict (product_id) do update set
    name = excluded.name, short_description = excluded.short_description, long_description = excluded.long_description,
    price = excluded.price, delivery_fee = excluded.delivery_fee, ingredients = excluded.ingredients,
    how_to_use = excluded.how_to_use, precautions = excluded.precautions, benefits = excluded.benefits,
    aliases = excluded.aliases, keywords = excluded.keywords, picture_url = excluded.picture_url,
    faqs = excluded.faqs, ad_text = excluded.ad_text, active = true, updated_at = now()
   where lingo_feeder.products.owner_id = p_user;

  return jsonb_build_object('ok', true, 'product_id', v_id);
end $$;

-- Removed: hidden everywhere (orders, chats and ads that used it keep its name).
create or replace function feeder.remove_own_product(p_user uuid, p_id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update feeder.products set active = false, updated_at = now() where product_id = p_id and owner_id = p_user and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  delete from feeder.customer_products where user_id = p_user and product_id = p_id;
  update lingo_feeder.products set active = false, updated_at = now() where product_id = p_id and owner_id = p_user;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function feeder.join_space(uuid, text, text), feeder.save_own_product(uuid, jsonb), feeder.remove_own_product(uuid, int) from public, anon, authenticated;
grant execute on function feeder.join_space(uuid, text, text), feeder.save_own_product(uuid, jsonb), feeder.remove_own_product(uuid, int) to service_role;
grant usage, select on sequence feeder.own_product_id to service_role;

-- ---------------------------------------------------------------------
-- 7. Which plan a seller has for one tool (jobs without a session): Feeder or MetaFlow.
-- ---------------------------------------------------------------------
create or replace function feeder.tool_plan(p_user uuid, p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when bool_or(o.status in ('setting_up', 'active', 'paused')) then 'paid'
    when bool_or(o.status = 'trial' and o.trial_ends_at > now()) then 'trial'
    when bool_or(k.is_active and k.price_monthly = 0 and coalesce(k.price_yearly, 0) = 0 and k.setup_fee = 0) then 'paid'
  end
    from public.packages k
    join public.products p on p.id = k.product_id and p.slug in ('feeder', 'metaflow')
    left join public.orders o on o.package_id = k.id and o.user_id = p_user
   where k.slug = p_slug or p_slug = any (k.includes);
$$;
revoke execute on function feeder.tool_plan(uuid, text) from public, anon, authenticated;
grant execute on function feeder.tool_plan(uuid, text) to service_role;
