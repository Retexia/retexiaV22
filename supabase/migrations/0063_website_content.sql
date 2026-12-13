-- 0063 · Website content for the new retexia.com (PayHere review)
--
-- Run it AFTER the new website is live: it uses text the old website can't show
-- ({company}, {address}, [[card]]…[[/card]], order notes in the example chats).
-- Safe to run again. It changes website text only: no orders, customers or prices.
--
-- Text in {braces} is filled in by the website: {company} and {company_number}
-- from apps/web/lib/company.ts; {address}, {phone}, {email} and {hours} from
-- Admin → Settings → General. [[card]]…[[/card]] shows only while card payment is
-- switched on (PAYHERE_ENABLED) and [[no-card]]…[[/no-card]] only while it is off.

-- ---------------------------------------------------------------------
-- Helpers (gone when the session ends)
-- ---------------------------------------------------------------------
-- null keeps the old value, '' empties it; content is merged into what is there.
create or replace function pg_temp.sec(p_page text, p_type text, p_title text, p_subtitle text, p_content jsonb default '{}')
returns void language sql as $f$
  update public.page_sections s
     set title = case when p_title is null then s.title else nullif(p_title, '') end,
         subtitle = case when p_subtitle is null then s.subtitle else nullif(p_subtitle, '') end,
         content = s.content || p_content
    from public.pages g
   where g.id = s.page_id and g.slug = p_page and s.type = p_type;
$f$;

-- Finds the question by its old or new wording; adds it when it isn't there.
create or replace function pg_temp.faq(p_product text, p_sort int, p_old text, p_question text, p_answer text)
returns void language plpgsql as $f$
declare
  v_product uuid := (select id from public.products where slug = p_product);
begin
  if p_product is not null and v_product is null then return; end if;
  update public.faqs set question = p_question, answer = p_answer
   where product_id is not distinct from v_product and question in (p_old, p_question);
  if not found then
    insert into public.faqs (product_id, question, answer, sort_order) values (v_product, p_question, p_answer, p_sort);
  end if;
end;
$f$;

create or replace function pg_temp.seo(p_page text, p_title text, p_seo_title text, p_description text)
returns void language sql as $f$
  update public.pages set title = coalesce(p_title, title), seo_title = coalesce(p_seo_title, seo_title), seo_description = p_description where slug = p_page;
$f$;

-- ---------------------------------------------------------------------
-- 1. Company details
-- ---------------------------------------------------------------------
update public.site_settings
   set address = 'No. 238/7, Rendapola Road, Thalangama North, Battaramulla',
       contact_phone = '+94752738020',
       whatsapp_number = '+94752738020',
       contact_email = 'admin@retexia.com',
       business_hours = 'Monday to Saturday, 9:00 am to 6:00 pm',
       copyright_text = '© {year} {company}. Company No. {company_number}.'
 where id = 1;

-- ---------------------------------------------------------------------
-- 2. Menus
-- ---------------------------------------------------------------------
update public.navigation_items set href = '/products' where location = 'header' and label = 'Get started' and href = '/lingo#pricing';
update public.navigation_items set label = 'Privacy Policy' where location = 'footer_legal' and href = '/privacy';
update public.navigation_items set label = 'Terms of Service' where location = 'footer_legal' and href = '/terms';
update public.navigation_items set label = 'Refund & Cancellation Policy' where location = 'footer_legal' and href = '/refund-policy';

-- ---------------------------------------------------------------------
-- 3. Page titles and descriptions (search results, shared links)
-- ---------------------------------------------------------------------
select pg_temp.seo('products', null, null, 'Compare Retexia''s tools: Lingo for WhatsApp, Post for social media, Feeder and MetaFlow for online sellers, and Plan, which is free. Prices in LKR.');
select pg_temp.seo('contact', null, 'Contact Retexia', 'Talk to the Retexia team by WhatsApp, phone, email or the contact form. Our office is in Battaramulla, Sri Lanka. We reply within one working day.');
select pg_temp.seo('terms', 'Terms of Service', null, 'The terms for using retexia.com and Retexia Lingo, Post, Feeder, MetaFlow and Plan: billing, renewals, cancelling, refunds and fair use.');
select pg_temp.seo('privacy', 'Privacy Policy', null, 'What information Retexia collects, why, who we share it with, how long we keep it, and how to see, correct or delete yours.');
select pg_temp.seo('refund-policy', 'Refund & Cancellation Policy', null, 'How to cancel a Retexia plan, when it stops, who can get a refund, and how long refunds take.');
select pg_temp.seo('post', null, null, 'Post prepares posts in your brand for Facebook and Instagram every day and publishes them on time. Plans from LKR 8,900 a month.');
select pg_temp.seo('feeder', null, 'Retexia Feeder · Ads, comments and orders for Feeder resellers', 'For Feeder resellers: launch ads in one click, answer every comment, take WhatsApp orders and get one courier file. Plans from LKR 1,900 a month, free for 14 days.');
select pg_temp.seo('metaflow', null, null, 'For any online seller in Sri Lanka, with your own products: ads in one click, every comment answered, WhatsApp orders and one courier file in your format. Free for 14 days.');

-- The web development product is hidden, so its "coming soon" page goes too.
update public.pages g set is_published = false, show_in_sitemap = false
 where g.slug = 'web-development' and exists (select 1 from public.products p where p.slug = 'web-development' and p.status <> 'live');

-- ---------------------------------------------------------------------
-- 4. Home
-- ---------------------------------------------------------------------
select pg_temp.sec('', 'hero', null, 'Retexia makes simple tools that reply to your customers, post for you and run your ads, so you can get on with your work.', $json${
  "chat": {"name": "Nimali Fashion", "status": "Replies instantly", "messages": [
    {"from": "customer", "text": "Dress eka M size thiyenawada?"},
    {"from": "business", "text": "Ow, M thiyenawa. Floral midi dress eka LKR 4,850. Colombo delivery LKR 350."},
    {"from": "customer", "text": "Hari, ekak ganna ona"},
    {"from": "order", "text": "Order confirmed\n1 × Floral midi dress, M\nLKR 5,200 with delivery"}
  ]},
  "primary_cta": {"href": "/products", "label": "See products"},
  "secondary_cta": {"href": "/contact", "label": "Talk to us"}
}$json$);
select pg_temp.sec('', 'products', null, 'Pick a tool, tell us about your business, and switch it on.');
select pg_temp.sec('', 'steps', null, null, $json${"items": [
  {"icon": "message-square-text", "title": "Tell us about your business", "text": "Fill in a short form or message us. It takes about ten minutes."},
  {"icon": "wrench", "title": "We set it up for you", "text": "We build it, test it with real questions and show you before it goes live. Lingo takes 1–3 working days."},
  {"icon": "coffee", "title": "It runs, you relax", "text": "Your tool works every day. We keep an eye on it and help when you need a change."}
]}$json$);
select pg_temp.sec('', 'about', null, null, $json${"stats": [
  {"value": "24/7", "label": "Replies, day and night"},
  {"value": "4", "label": "Languages: English, Sinhala, Tamil and Singlish"},
  {"value": "1–3", "label": "Working days to set up Lingo"}
]}$json$);
select pg_temp.sec('', 'cta', null, 'Tell us about your business. Lingo can be answering your WhatsApp customers in 1–3 working days.', $json${
  "primary_cta": {"href": "/lingo#pricing", "label": "See Lingo plans"}
}$json$);

-- ---------------------------------------------------------------------
-- 5. Products page and Lingo
-- ---------------------------------------------------------------------
select pg_temp.sec('products', 'hero', null, 'Ready-made tools, priced for small businesses in Sri Lanka.');
select pg_temp.sec('lingo', 'hero', null, null, $json${
  "chat": {"name": "Kandy Cakes", "status": "Replies instantly", "messages": [
    {"from": "customer", "text": "Hi, chocolate cake 1kg price ekka?"},
    {"from": "business", "text": "Chocolate fudge 1kg is LKR 3,900. Kandy town delivery is free for orders above LKR 3,000."},
    {"from": "customer", "text": "Sunday ta ganna puluwanda?"},
    {"from": "business", "text": "Ow. Sunday 10 am to 6 pm pickup or delivery. Name eka saha time eka ewanna, mama order eka save karannam."},
    {"from": "customer", "text": "Amaya, 4 pm. Thank you"},
    {"from": "order", "text": "Order saved\n1 × Chocolate fudge cake, 1kg\nAmaya, Sunday 4 pm\nLKR 3,900"}
  ]},
  "primary_cta": {"href": "#pricing", "label": "See Lingo plans"}
}$json$);
select pg_temp.sec('lingo', 'cta', null, 'Pick a plan today. Lingo is usually ready 1–3 working days after your payment is confirmed.', $json${"primary_cta": {"href": "#pricing", "label": "See Lingo plans"}}$json$);

-- ---------------------------------------------------------------------
-- 6. Post and Plan
-- ---------------------------------------------------------------------
select pg_temp.sec('post', 'hero', null, null, $json${"primary_cta": {"href": "#pricing", "label": "See Post plans"}}$json$);
select pg_temp.sec('post', 'cta', null, null, $json${"primary_cta": {"href": "#pricing", "label": "See Post plans"}}$json$);
select pg_temp.sec('plan', 'hero', null, null, $json${"primary_cta": {"href": "/signup?next=https%3A%2F%2Fplan.retexia.com", "label": "Create a free account"}}$json$);
select pg_temp.sec('plan', 'cta', null, 'Create a Retexia account with your name and email, confirm your email, and set your first goal. No card needed.', $json${"primary_cta": {"href": "/signup?next=https%3A%2F%2Fplan.retexia.com", "label": "Create a free account"}}$json$);

-- ---------------------------------------------------------------------
-- 7. Feeder and MetaFlow: the same tools for two kinds of seller
-- ---------------------------------------------------------------------
update public.products set
  tagline = 'Ads, comments and orders handled, for Feeder resellers',
  description = 'For people who resell Feeder products: ads launched in one click, every comment answered, WhatsApp orders taken day and night, and every lead in one courier file. It works with Feeder''s product list.'
 where slug = 'feeder';
update public.products set tagline = 'Ads, comments and orders handled, for any online seller' where slug = 'metaflow';

select pg_temp.sec('feeder', 'hero', 'Sell Feeder products without the busywork', 'For Feeder resellers: launch your ads in one click, answer every comment, take WhatsApp orders day and night, and turn every lead into one courier file.', $json${
  "visual": "lingo_chat",
  "chat": {"name": "Feeder reseller", "status": "Replies instantly", "messages": [
    {"from": "customer", "text": "මේක තාම තියෙනවද?"},
    {"from": "business", "text": "ඔව්, තියෙනවා. එකක් LKR 3,490යි, delivery LKR 350යි. ඇණවුම් කරන්නද?"},
    {"from": "customer", "text": "ඔව්, එකක් එවන්න"},
    {"from": "order", "text": "Order confirmed\n1 item, cash on delivery\nLKR 3,840 with delivery\nAdded to your courier file"}
  ]},
  "primary_cta": {"href": "#pricing", "label": "See Feeder plans"}
}$json$);
select pg_temp.sec('feeder', 'features', 'Every tool a Feeder reseller needs', 'They all work with Feeder''s product list, so you pick a product instead of typing it in.');
select pg_temp.sec('feeder', 'steps', 'Start selling in three steps', '', $json${"items": [
  {"icon": "clipboard-list", "title": "Choose a plan", "text": "Take one tool or all of them. Every plan is free for 14 days and your panel opens straight away."},
  {"icon": "cable", "title": "Connect your accounts", "text": "Your Facebook Page, ad account and WhatsApp number, once."},
  {"icon": "circle-check", "title": "Sell every day", "text": "Launch ads, answer comments, take orders and download your courier file in one panel."}
]}$json$);
select pg_temp.sec('feeder', 'pricing', 'Every tool free for 14 days', 'Pick one tool or all of them. Nothing to pay now, and nothing is charged when the trial ends.', $json${"note": "Feeder is for Feeder resellers and uses Feeder's product list. Selling your own products? [Retexia MetaFlow](/metaflow) has the same tools for any business."}$json$);
select pg_temp.sec('feeder', 'faq', 'Questions about Feeder', '');
select pg_temp.sec('feeder', 'cta', null, 'Start your 14 free days. Your Feeder panel opens as soon as you sign up.', $json${"primary_cta": {"href": "#pricing", "label": "See Feeder plans"}}$json$);

insert into public.product_features (id, product_id, icon, title, description, sort_order)
select md5('retexia:feature:feeder:' || f.n)::uuid, p.id, f.icon, f.title, f.description, f.n
  from public.products p,
       (values
         (1, 'list-checks', 'Feeder''s product list', 'The tools already know Feeder''s products, so there is no list for you to build.'),
         (2, 'megaphone', 'Ads in one click', 'Drop your videos or images and press Launch: campaign, ad sets, ads and lead form on Facebook, Instagram and TikTok.'),
         (3, 'message-circle', 'Orders on WhatsApp', 'The WhatsApp order assistant answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order.'),
         (4, 'message-circle-reply', 'Every comment answered', 'Replies to comments on your ads and posts within a minute, and hides phone numbers, links and bad words.'),
         (5, 'trending-up', 'Budget to what sells', 'Scale watches your cost per lead every hour, gives the winners more and stops what only spends.'),
         (6, 'file-spreadsheet', 'One courier file', 'Facebook, TikTok and CRM leads are checked, matched to the right product and put in one courier file.')
       ) as f (n, icon, title, description)
 where p.slug = 'feeder'
on conflict (id) do update set icon = excluded.icon, title = excluded.title, description = excluded.description, sort_order = excluded.sort_order;

select pg_temp.sec('metaflow', 'hero', null, null, $json${
  "visual": "lingo_chat",
  "chat": {"name": "Gadget shop", "status": "Replies instantly", "messages": [
    {"from": "customer", "text": "Headset eka Galle walata delivery thiyenawada?"},
    {"from": "business", "text": "Ow, thiyenawa. Headset eka LKR 5,900, delivery LKR 350. Cash on delivery puluwan."},
    {"from": "customer", "text": "Hari, ekak ewanna"},
    {"from": "order", "text": "Order confirmed\n1 × Wireless headset, cash on delivery\nLKR 6,250 with delivery\nAdded to your courier file"}
  ]},
  "primary_cta": {"href": "#pricing", "label": "See MetaFlow plans"}
}$json$);
select pg_temp.sec('metaflow', 'steps', null, null, $json${"items": [
  {"icon": "package-plus", "title": "Add your products", "text": "Name, price, photo, ad text and your lead form names."},
  {"icon": "cable", "title": "Connect your accounts", "text": "Your Facebook Page, ad account and WhatsApp number, once."},
  {"icon": "circle-check", "title": "Let it run", "text": "Your ads go out, comments and WhatsApp customers get answers, and your courier file is ready to download."}
]}$json$);
select pg_temp.sec('metaflow', 'pricing', null, 'Pick one tool or all of them. Nothing to pay now, and nothing is charged when the trial ends.', $json${"note": "MetaFlow is for any business: you add your own products and choose the columns of your courier file. Reselling Feeder products? [Retexia Feeder](/feeder) has the same tools with Feeder's product list."}$json$);
select pg_temp.sec('metaflow', 'cta', null, null, $json${"primary_cta": {"href": "#pricing", "label": "See MetaFlow plans"}}$json$);
update public.product_features f
   set description = 'The WhatsApp order assistant answers the customers from your ads on your own number in Sinhala, Singlish or English, and takes the order.'
  from public.products p where p.id = f.product_id and p.slug = 'metaflow' and f.title = 'Sells on WhatsApp';

-- ---------------------------------------------------------------------
-- 8. Plans: names, badges, buttons and limits in plain words
-- ---------------------------------------------------------------------
update public.packages set badge = 'Recommended' where badge = 'Most popular';

-- The card itself says "Free for 14 days first", so the badge and small print don't repeat it.
update public.packages k
   set badge = case when k.slug = 'all-tools' then 'Recommended' end,
       cta_label = 'Start free trial',
       fine_print = case k.slug
         when 'all-tools' then 'All tools, AI limits: 500 Auto comment answers and 2,000 WhatsApp assistant replies in total during the free trial; 1,200 Auto comment answers a month on the paid plan.'
         when 'auto-comment' then 'Auto comment, AI limits: 500 answers in total during the free trial; 1,200 answers a month on the paid plan. When they run out, comments get the ready-made replies you wrote until the next month starts.'
       end
  from public.products p
 where p.id = k.product_id and p.slug in ('feeder', 'metaflow') and k.trial_days > 0;

update public.packages k set name = 'Bulk create'
  from public.products p where p.id = k.product_id and p.slug = 'feeder' and k.slug = 'bulk-import-v2';
update public.packages k set tagline = case p.slug when 'feeder' then 'Facebook, TikTok and your CRM sheets become one courier file' else 'Facebook, TikTok and your CRM sheets become one courier file, in your format' end
  from public.products p where p.id = k.product_id and p.slug in ('feeder', 'metaflow') and k.slug = 'bulk-import-v2';

update public.packages k
   set name = 'WhatsApp order assistant',
       tagline = 'Answers your WhatsApp ad customers and takes their orders, day and night',
       description = 'Customers who tap your Click-to-WhatsApp ads are answered on your own WhatsApp number: the assistant sends the product photo and details, greets them by name, answers in Sinhala, Singlish or English (typed, voice notes and photos), takes the name, address and phone number with simple buttons and confirms the order. Every chat gets a status, so you see who ordered, who is still asking and who to call.'
  from public.products p where p.id = k.product_id and p.slug in ('feeder', 'metaflow') and k.slug = 'lingo-feeder';

update public.packages k
   set tagline = 'Bulk create, Autopublish, Auto comment, the WhatsApp order assistant and Scale together',
       description = case p.slug
         when 'feeder' then 'Every Feeder tool in one plan: launch your ads in one click, answer every comment, let the assistant take WhatsApp orders, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file. LKR 18,000 a month if you buy them one by one.'
         else 'Every MetaFlow tool in one plan: launch your ads in one click, answer every comment, let the assistant take WhatsApp orders, let Scale move your budget to the ads that bring cheap leads, and turn every lead into one courier file in your own format. LKR 18,000 a month if you buy them one by one.' end
  from public.products p where p.id = k.product_id and p.slug in ('feeder', 'metaflow') and k.slug = 'all-tools';

update public.package_features f
   set label = v.new
  from public.packages k, public.products p,
       (values
         ('Bulk create v2: every product''s ads from one sheet', 'Bulk create: every lead in one courier file'),
         ('Lingo Feeder: sells on WhatsApp day and night', 'WhatsApp order assistant: answers and takes orders day and night'),
         ('Lingo: sells on WhatsApp day and night', 'WhatsApp order assistant: answers and takes orders day and night'),
         ('Lingo answers on your own WhatsApp number (official WhatsApp Cloud API), day and night', 'Answers on your own WhatsApp number (official WhatsApp Cloud API), day and night'),
         ('Cost per WhatsApp order with Lingo Feeder', 'Cost per WhatsApp order, with the WhatsApp order assistant'),
         ('Cost per WhatsApp order with Lingo', 'Cost per WhatsApp order, with the WhatsApp order assistant')
       ) as v (old, new)
 where k.id = f.package_id and p.id = k.product_id and p.slug in ('feeder', 'metaflow') and f.label = v.old;

-- ---------------------------------------------------------------------
-- 9. Questions and answers
-- ---------------------------------------------------------------------
select pg_temp.faq(null, 2, 'Do I need technical skills?', 'Do I need technical skills?',
  'No. We set Lingo up for you, test it and show you how it works. Post, Feeder, MetaFlow and Plan open in your browser with simple steps to follow, and we help on WhatsApp if you get stuck.');
select pg_temp.faq(null, 3, 'How do I pay?', 'How do I pay?',
  '[[card]]By debit or credit card through PayHere, or by bank transfer.[[/card]][[no-card]]By bank transfer: you see our bank details when you order, upload the slip in your account, and we confirm it within one working day.[[/no-card]] You pay monthly or yearly, in Sri Lankan rupees (LKR). Plans renew automatically until you cancel, and you can cancel any time from your account.');
select pg_temp.faq(null, 5, 'Where is my data kept?', 'Where is my data kept?',
  'With Supabase, a cloud database provider, on servers in Singapore. We only use your data to run the service. Our [Privacy Policy](/privacy) has the details.');

select pg_temp.faq('lingo', 1, 'Do I need a new WhatsApp number?', 'Do I need a new WhatsApp number?',
  'No. Lingo works on the number your customers already know. You link it once by scanning a QR code with your phone, and we help you do it. You can also start with a new number if you prefer.');
select pg_temp.faq('lingo', 4, 'How long does setup take?', 'How long does setup take?',
  'Usually 1–3 working days after your payment is confirmed, depending on how many products or services you have.');
select pg_temp.faq('lingo', 7, 'Can I cancel?', 'Can I cancel?',
  'Yes, any time. Open your order in your account and press **Cancel subscription**. Lingo keeps working until the end of the period you paid for and you are not charged again. Refunds follow our [Refund & Cancellation Policy](/refund-policy).');

select pg_temp.faq('post', 6, 'Can I cancel?', 'Can I cancel?',
  'Yes, any time. Open your order in your account and press **Cancel subscription**. Posting stops at the end of the period you paid for and you are not charged again. Your posts stay on Facebook and Instagram. Refunds follow our [Refund & Cancellation Policy](/refund-policy).');

select pg_temp.faq('plan', 2, 'Do I need another Retexia product to use it?', 'Do I need another Retexia product to use it?',
  'No. [Create a free Retexia account](/signup?next=https%3A%2F%2Fplan.retexia.com) with your name and email, confirm your email, and Plan opens. Already have an account? Sign in at [plan.retexia.com](https://plan.retexia.com).');

select pg_temp.faq('metaflow', 2, 'How is MetaFlow different from Feeder?', 'How is MetaFlow different from Feeder?',
  'MetaFlow is for any business: you add your own products and choose the columns of your courier file. [Retexia Feeder](/feeder) has the same tools, but it is for Feeder resellers and uses Feeder''s product list.');
select pg_temp.faq('metaflow', 3, 'Is it really free for 14 days?', 'Is it really free for 14 days?',
  'Yes. Every plan is free for 14 days and we don''t ask for a card. We remind you 4 days before and 1 day before it ends. Nothing is charged when it ends: the tools stop until you choose to pay, and your setup is kept.');
select pg_temp.faq('metaflow', 5, 'Which accounts do I need?', 'Which accounts do I need?',
  'A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for the WhatsApp order assistant. You connect them once under Connections.');

select pg_temp.faq('feeder', 1, '', 'Who is Feeder for?',
  'People who resell Feeder products. The tools use Feeder''s product list, so you don''t have to add products yourself.');
select pg_temp.faq('feeder', 2, '', 'How is Feeder different from MetaFlow?',
  'They have the same tools. Feeder is for Feeder resellers and uses Feeder''s product list. With [Retexia MetaFlow](/metaflow) you add your own products and choose the columns of your courier file.');
select pg_temp.faq('feeder', 3, '', 'Is it really free for 14 days?',
  'Yes. Every plan is free for 14 days and we don''t ask for a card. We remind you 4 days before and 1 day before it ends. Nothing is charged when it ends: the tools stop until you choose to pay, and your setup is kept.');
select pg_temp.faq('feeder', 4, '', 'How do I start?',
  'Choose a plan, press **Start free trial** and answer a few questions. Your Feeder panel opens straight away. There you connect your accounts and start working.');
select pg_temp.faq('feeder', 5, '', 'Which accounts do I need?',
  'A Facebook Page and ad account for Autopublish, Auto comment and Scale, and a WhatsApp Business number for the WhatsApp order assistant. You connect them once under Connections.');
select pg_temp.faq('feeder', 6, '', 'How do I pay after the trial?',
  'We message you about continuing and tell you how to pay. Plans are monthly or yearly, in LKR, and you can cancel any time.');

-- ---------------------------------------------------------------------
-- 10. Checkout and account wording
-- ---------------------------------------------------------------------
-- The checkout has its own box for the terms and the refund policy, on every plan.
update public.form_fields x set is_visible = false
  from public.forms f
 where f.id = x.form_id and f.slug in ('lingo-onboarding', 'web-development-onboarding') and x.key = 'agree';
update public.form_fields x
   set label = 'I understand that posts I don''t deny are published automatically (I can turn this off in my Post settings)'
  from public.forms f
 where f.id = x.form_id and f.slug = 'post-onboarding' and x.key = 'agree';

-- The Feeder order form still had sample text typed while it was being made.
update public.forms set title = 'Start Feeder', description = 'A few details so we can open your 14 free days.' where slug = 'feeder-onboarding';
update public.form_steps s set title = 'About you', description = 'How we reach you.'
  from public.forms f where f.id = s.form_id and f.slug = 'feeder-onboarding' and s.title = 'Contact';
update public.form_fields x
   set placeholder = case x.key when 'phone_number' then '+94 77 123 4567' end,
       type = case x.key when 'phone_number' then 'phone' else x.type end,
       prefill_from = case x.key when 'full_name' then 'profile.full_name' when 'email_address' then 'user.email' else 'profile.whatsapp' end
  from public.forms f
 where f.id = x.form_id and f.slug = 'feeder-onboarding' and x.key in ('full_name', 'email_address', 'phone_number');

update public.order_statuses set description = 'Pay to start. Your order is saved; you can pay any time from your account.' where key = 'awaiting_payment';
update public.order_statuses set description = 'Your trial is running. Open your panel and use everything. Nothing is charged automatically when it ends.' where key = 'trial';
update public.order_statuses set description = 'Your trial has ended and nothing was charged. Your setup is kept.' where key = 'trial_ended';
update public.order_status_transitions
   set customer_note_template = 'Good news: your request is approved. Open it in your Retexia account to see how to pay.'
 where to_status = 'awaiting_payment' and customer_note_template is not null;

update public.site_strings s set value = v.value
  from (values
    ('form.optional', 'optional'),
    ('error.404.text', 'The link may be old or mistyped. Go to the home page, or tell us what you were looking for.'),
    ('error.500.title', 'Something went wrong'),
    ('hero.chat_label', 'Example conversation'),
    ('order.pay.amount', '{plan}: {total} to start{setup}, then {price} {cycle}.'),
    ('order.pay.title', 'Pay to start'),
    ('order.proof.checking', 'Thank you. We are checking your payment from {date} and will confirm it soon. Your panel opens as soon as it''s confirmed.'),
    ('order.proof.received', 'Payment slip received'),
    ('order.proof.title', 'Paid? Send us the slip'),
    ('product.from_price', 'From {price}/month')
  ) as v (key, value)
 where s.key = v.key;
-- Texts of screens that no longer exist.
delete from public.site_strings where key in (
  'error.404.eyebrow', 'error.404.title_start', 'error.404.title_highlight', 'error.500.eyebrow',
  'onboarding.billed_monthly', 'onboarding.billed_yearly', 'onboarding.change_package', 'onboarding.change_package_text', 'onboarding.existing_text', 'onboarding.existing_title',
  'onboarding.existing_view', 'onboarding.meta_title', 'onboarding.no_payment_now', 'onboarding.not_ready_text', 'onboarding.not_ready_title', 'onboarding.package_changed',
  'onboarding.pay_yearly', 'onboarding.restored_text', 'onboarding.restored_title', 'onboarding.review_text', 'onboarding.review_title', 'onboarding.selected_package',
  'onboarding.start_over', 'onboarding.summary', 'onboarding.use_package', 'contact.whatsapp_text', 'contact.whatsapp_title', 'order.pay.no_instructions', 'order.success.next', 'order.success.ref', 'order.success.text',
  'order.success.title', 'order.success.whatsapp', 'pricing.included', 'product.join_waitlist', 'product.learn_more', 'product.status.coming_soon', 'product.status.live', 'theme.system');

-- ---------------------------------------------------------------------
-- 11. Terms of Service, Refund & Cancellation Policy, Privacy Policy
-- ---------------------------------------------------------------------
select pg_temp.sec('terms', 'rich_text', 'Terms of Service', 'Last updated: 13 December 2026', jsonb_build_object('body', $md$These terms are the agreement between you and us when you use retexia.com or any Retexia product. By creating an account or placing an order, you agree to them, to our [Refund & Cancellation Policy](/refund-policy) and to our [Privacy Policy](/privacy).

## 1. Who we are

{company} is a private limited company incorporated in Sri Lanka under the Companies Act No. 7 of 2007. Our company number is {company_number} and our registered office is at {address}.

In these terms, "Retexia", "we" and "us" mean this company. "You" means the person or business that uses our services.

You can reach us at {email}, or by phone and WhatsApp on {phone}, {hours}.

## 2. The services

- [Retexia Lingo](/lingo) answers your customers on WhatsApp.
- [Retexia Post](/post) prepares and publishes your Facebook and Instagram posts.
- [Retexia Feeder](/feeder) runs ads, comments, WhatsApp orders and courier files for Feeder resellers.
- [Retexia MetaFlow](/metaflow) has the same tools for any business, with your own products.
- [Retexia Plan](/plan) is a free goal and task tracker.
- **Custom work**, such as websites, apps, automations and marketing, is done under a written quote or agreement that you and we both accept. If the quote says something different from these terms, the quote applies to that work.

Each product page says what every plan includes and its limits. Some tools use artificial intelligence to write replies, posts and suggestions. It can make mistakes, so check what matters and tell us when something is wrong.

## 3. Accounts

You need an account to order. You must be at least 18 years old and allowed to act for the business you sign up. Give us correct details and keep them up to date.

Keep your password safe. You are responsible for what happens in your account, so tell us straight away if you think someone else has used it.

## 4. Subscriptions and billing

- Prices are in Sri Lankan rupees (LKR), as shown on each product page and in the order summary before you order.
- You pay in advance, monthly or yearly.
- **Plans auto-renew.** Your plan renews automatically at the end of each billing period, at the price of your plan, until you cancel.
- If you pay by card, your saved card is charged for each renewal. If you pay by bank transfer, you make each payment yourself and nothing is taken from your account.
- Lingo plans have a one-time setup fee. It is charged with the first payment.
- Fees that Meta charges for WhatsApp messages, such as marketing messages, are billed at cost, as explained on the [Lingo page](/lingo#faq).

## 5. Payment processing

Card payments are processed securely by PayHere (PayHere (Pvt) Ltd), a Sri Lankan payment gateway. You enter your card details in PayHere's secure payment window. We never see or store your full card number.

For bank transfers, you upload the payment slip in your account. Your plan starts when we have confirmed the payment. The ways you can pay for an order are shown when you place it.

## 6. Free trials

Feeder and MetaFlow plans start with a free trial of 14 days. Each customer can try each plan once.

We don't ask for a card, and the trial does not turn into a paid plan by itself. We remind you before it ends. When it ends, nothing is charged and the tools stop until you choose to continue and pay. Your setup is kept. You can cancel a trial at any time from your account.

## 7. Failed payments

If a renewal payment fails or is late, we tell you. For card payments, PayHere may try the card again over the next days. We may suspend your plan after 7 days of non-payment. It starts again when the payment is made.

## 8. Price changes

We tell you by email or WhatsApp at least 30 days before we change the price of your plan. If you don't agree with the new price, you can cancel before it starts.

## 9. Cancelling

You can cancel at any time. Open your order in your [Retexia account](/account) and press **Cancel subscription**, or email {email}. You keep access until the end of the period you paid for, and you are not charged again.

## 10. Refunds

You can ask for a refund within 14 days of your first payment, for monthly and yearly plans. A setup fee is refunded only if we have not started your setup. The full rules are in our [Refund & Cancellation Policy](/refund-policy).

## 11. Acceptable use

When you use Retexia, you agree:

- not to send spam or message people who have not agreed to hear from you;
- not to sell or advertise products that are illegal in Sri Lanka or that the platform you use does not allow;
- to follow the rules of Meta, WhatsApp, Instagram, TikTok and Google when you use them through our products;
- not to mislead people, break the law or use content you have no right to use;
- not to try to break into, copy or overload our systems.

You keep ownership of your business information, products and messages. You allow us to use them only to provide the service to you.

## 12. Other companies' platforms

Our products work with services run by other companies, such as Meta, WhatsApp, Instagram, TikTok and Google. We don't control them. We are not responsible when they have an outage, change how they work, or limit or close your account, Page, number or ad account.

## 13. Our responsibility, and stopping a service

We work hard to keep every product running, but we can't promise it will never be interrupted. As far as the law allows, our total responsibility to you is limited to the amount you paid us in the three months before the problem happened, and we are not responsible for lost profits or indirect losses.

We may decline an order and refund it in full. We may suspend or end a service that is used against these terms, that has not been paid for, or that puts other people or our systems at risk. Where we can, we tell you first so you can put it right.

## 14. Governing law

These terms are governed by the laws of Sri Lanka. Any dispute is decided by the courts of Colombo.

## 15. Changes to these terms

We may update these terms. If a change matters, we tell you by email or on this page before it takes effect. The date at the top shows the latest version.

## Contact

**{company}**\
Company No. {company_number}\
{address}\
Email: {email}\
Phone and WhatsApp: {phone}\
{hours}$md$::text));

select pg_temp.sec('refund-policy', 'rich_text', 'Refund & Cancellation Policy', 'Last updated: 13 December 2026', jsonb_build_object('body', $md$You can cancel any Retexia plan at any time, and you can ask for a refund within 14 days of your first payment. This page explains exactly how both work.

## 1. What this policy covers

- All paid plans of Retexia Lingo, Post, Feeder and MetaFlow, monthly and yearly, paid by card or by bank transfer.
- Custom work, such as websites, apps and marketing: see section 8.

## 2. How to cancel

1. Sign in at [retexia.com](/account) and open **My products**.
2. Open the order you want to cancel.
3. Press **Cancel subscription** and confirm.

You can also email {email} or message us on WhatsApp at {phone} with your order number.

Your plan keeps working until the end of the billing period you already paid for. After that it stops, it is not renewed, and you are not charged again.

## 3. Refunds for plans

- **First payment:** ask within 14 days of your first payment and we refund the price of the plan in full. This is the same for monthly and yearly plans.
- **Renewals:** ask within 14 days of a renewal payment and we refund that payment in full. Cancel first, so the plan does not renew again.
- **After 14 days:** we don't refund the rest of a month or a year you have partly used. You can still cancel, and the plan works until the end of the period you paid for.
- **Orders we can't accept:** if we decline your order, we refund everything you paid, including the setup fee.

When we refund a plan, it stops when the refund is approved.

## 4. Setup fees

Lingo plans have a one-time setup fee. We refund it only if we have not started your setup. Once we have started building your Lingo, the setup fee is not refundable, even when the plan itself is refunded.

## 5. Free trials

Feeder and MetaFlow plans start with 14 free days. We don't ask for a card and nothing is charged during the trial or when it ends, so there is nothing to refund.

To stop a trial before it ends, open the order in your account and press **Cancel request**. The tools stop straight away. If you do nothing, the trial simply ends and you decide whether to pay and continue.

## 6. Duplicate or wrong charges

If you were charged twice, or charged a wrong amount, we always refund the wrong part in full. Tell us as soon as you see it.

## 7. How to ask for a refund

Email {email} or message us on WhatsApp at {phone}. Please include:

- your order number (for example LNG-2026-0001);
- the name and email on your Retexia account;
- the date and amount of the payment;
- why you are asking, so we can do better.

We reply within 1 working day.

Approved refunds are paid within 7–14 working days. Card payments go back to the card you paid with, through PayHere. Bank transfers go back to your bank account.

## 8. Custom work

Websites, apps, automations and marketing made for you are covered by the written quote or agreement for that work, including its payments, cancelling and refunds.

## 9. Payments made before this version

This version applies to payments made from 13 December 2026. For earlier payments, our previous policy still applies: a full refund, including the setup fee, when you ask within 14 days of your first payment.

## Contact

**{company}**\
Company No. {company_number}\
{address}\
Email: {email}\
Phone and WhatsApp: {phone}\
{hours}$md$::text));

select pg_temp.sec('privacy', 'rich_text', 'Privacy Policy', 'Last updated: 13 December 2026', jsonb_build_object('body', $md$This policy explains what information we collect, why we need it, who we share it with and what you can ask us to do with it.

## 1. Who is responsible for your data

{company} (company number {company_number}), of {address}, is the controller of the personal data described here. In this policy, "Retexia", "we" and "us" mean this company. For anything about your data, email {email} or call or message {phone}.

When your own customers write to you and our products answer them, you decide why their data is used and we process it for you.

## 2. What we collect

- **Account details:** your name, email address, phone and WhatsApp numbers, and your password, which is stored only in encrypted form.
- **Business details:** your business name, the answers you give when you order, your products, prices, logo and brand settings.
- **Connected accounts:** when you connect WhatsApp, a Facebook Page, Instagram, an ad account, TikTok or a Google Sheet, we get what the product needs to work: access tokens, messages, comments, posts, ad results and leads. You can disconnect them at any time.
- **Chat messages:** messages your customers send to a WhatsApp number or Page that Retexia answers, our replies, and the order details they give, such as name, address and phone number.
- **Messages you send us:** through the contact form, email or WhatsApp.
- **Usage data:** basic technical data, such as your browser type, IP address and the pages and actions used, to keep the service working and secure.
- **Cookies:** see section 8.

## 3. Payment data

When you pay by card, you enter your card details in PayHere's secure window and PayHere handles them. PayHere is PCI DSS compliant. We only store a payment reference or token, the amount, the date and whether the payment worked. We never see or store your full card number.

When you pay by bank transfer, we store the slip you upload and the payment details on it.

## 4. Why we use it, and our legal basis

- **To provide the service you ordered** (our contract with you): creating your account, setting up and running your products, taking payments, answering your questions and sending updates about your orders.
- **To keep the service secure and make it better** (our legitimate interest): preventing misuse, finding faults and understanding what needs work.
- **To meet legal duties:** for example, tax and accounting records.
- **With your consent:** product news, and the accounts you choose to connect. You can withdraw your consent at any time.

We do not sell your information.

## 5. Who we share it with

We share only what each company needs to do its part:

- **PayHere:** card payments and refunds.
- **Meta (WhatsApp, Facebook and Instagram):** messages, comments, posts, ads and lead forms, when you connect them.
- **TikTok:** ads and leads, when you connect it.
- **Google:** Google Sheets you connect, and Google Gemini, an AI service that helps write replies.
- **OpenAI:** an AI service that helps write replies, posts, images and suggestions.
- **Supabase:** our database, sign-in and file storage.
- **Vercel:** website and app hosting.
- **Cloudflare:** storage of the videos and images you upload for ads.
- **Resend:** the emails we send you.

Our automations and the WhatsApp connection for Lingo run on servers that we manage ourselves. We may also share information when the law requires it.

## 6. Where it is kept, and for how long

Our database is in Singapore. Some of the companies above process data in other countries. We choose providers with strong security and share only what is needed.

- **Account, order and payment records:** while your account is open, and afterwards for as long as the law requires, for example for tax.
- **Chats and other data in a product:** deleted within 90 days after the service ends, or sooner if you ask.
- **Messages you send us:** as long as we need them to help you.

## 7. Your rights

Under Sri Lanka's Personal Data Protection Act, No. 9 of 2022, you can ask us to:

- give you a copy of your personal data;
- correct it or complete it;
- delete it;
- stop using it where we rely on your consent or our legitimate interest;
- have a person look at a decision that was made only by a computer.

You can see and change most details in your [account](/account), and ask us to [delete your account](/delete-account). For anything else, email {email} from the address on your account and say what you need. It is free, and we reply within 30 days. If you are not happy with our answer, you can complain to the Data Protection Authority of Sri Lanka.

If you are a customer of a business that uses Retexia, please ask that business first. We help them with your request.

## 8. Cookies

We use only the cookies the site needs: they keep you signed in. Your browser also remembers your light or dark theme and the answers in an order you have not finished. We don't use advertising or tracking cookies on retexia.com. PayHere may set its own cookies when you pay.

## 9. Children

Retexia is for businesses and adults. It is not for anyone under 18, and we do not knowingly collect their data.

## 10. Security

We use encrypted connections, access controls and database rules that let each customer see only their own information. Access tokens for connected accounts can be read only by our servers. No system is perfectly safe, so if something happens to your data that could harm you, we will tell you.

## 11. Changes

If we change this policy in a way that matters, we tell you by email or on this page before the change takes effect.

## 12. Contact

**{company}**\
Company No. {company_number}\
{address}\
Email: {email}\
Phone and WhatsApp: {phone}\
{hours}$md$::text));
