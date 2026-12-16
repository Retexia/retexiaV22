-- =============================================================================
-- Retexia seed content
-- -----------------------------------------------------------------------------
-- Real, finished content for the site. Safe to run again: every insert uses
-- "on conflict do update". Rows without a natural key use stable ids made with
-- md5('retexia:<name>')::uuid so re-running updates the same rows.
--
-- REPLACE ME before launch: contact_email, contact_phone, whatsapp_number and
-- address in site_settings (see docs/DEPLOY.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Site settings
-- -----------------------------------------------------------------------------

insert into public.site_settings (
  id, site_name, tagline, seo_title_template, seo_default_title, seo_default_description,
  contact_email, contact_phone, whatsapp_number, whatsapp_default_message, address, business_hours,
  social_links, footer_text, copyright_text, announcement_enabled, announcement_text,
  announcement_href, theme, default_theme, currency_code, currency_locale, auth_google_enabled,
  auth_magic_link_enabled, maintenance_mode, maintenance_message
) values (
  1,
  'Retexia',
  'Simple tools that run your business busywork',
  '%s · Retexia',
  'Retexia · Simple tools for busy businesses',
  'Ready-made tools for Sri Lankan small businesses, set up for you. Your WhatsApp answers customers by itself, and we build websites, apps and automations too.',
  'admin@retexia.com',
  '+94 70 000 0000',
  '+94700000000',
  'Hi Retexia, I would like to know more.',
  'Colombo, Sri Lanka',
  'Monday to Saturday, 9.00 am to 6.00 pm',
  '[]'::jsonb,
  'Simple tools that run your business busywork. Made in Sri Lanka.',
  '© {year} Retexia. All rights reserved.',
  false,
  'Retexia Lingo is open for early customers. Setup by our team is included.',
  '/lingo#pricing',
  '{}'::jsonb,
  'light',
  'LKR',
  'en-LK',
  false,
  true,
  false,
  'We are making a few improvements. Please check back in a little while.'
)
on conflict (id) do update set
  site_name = excluded.site_name,
  tagline = excluded.tagline,
  seo_title_template = excluded.seo_title_template,
  seo_default_title = excluded.seo_default_title,
  seo_default_description = excluded.seo_default_description,
  contact_email = excluded.contact_email,
  contact_phone = excluded.contact_phone,
  whatsapp_number = excluded.whatsapp_number,
  whatsapp_default_message = excluded.whatsapp_default_message,
  address = excluded.address,
  business_hours = excluded.business_hours,
  social_links = excluded.social_links,
  footer_text = excluded.footer_text,
  copyright_text = excluded.copyright_text,
  announcement_enabled = excluded.announcement_enabled,
  announcement_text = excluded.announcement_text,
  announcement_href = excluded.announcement_href,
  theme = excluded.theme,
  default_theme = excluded.default_theme,
  currency_code = excluded.currency_code,
  currency_locale = excluded.currency_locale,
  auth_google_enabled = excluded.auth_google_enabled,
  auth_magic_link_enabled = excluded.auth_magic_link_enabled,
  maintenance_mode = excluded.maintenance_mode,
  maintenance_message = excluded.maintenance_message;

-- -----------------------------------------------------------------------------
-- Order statuses
-- -----------------------------------------------------------------------------

insert into public.order_statuses (key, label, description, tone, is_final, customer_can_cancel, sort_order) values
  ('submitted', 'Submitted', 'We received your request. We will review it within one working day.', 'brand', false, true, 1),
  ('reviewing', 'Reviewing', 'We are reviewing your details and may message you with a quick question.', 'brand', false, true, 2),
  ('awaiting_payment', 'Awaiting payment', 'Pay to start setup. We have sent the payment details to your email and WhatsApp.', 'warning', false, true, 3),
  ('setting_up', 'Setting up', 'We are building and testing your setup. We will message you when it is ready.', 'brand', false, false, 4),
  ('active', 'Active', 'Live. Everything is running.', 'success', false, false, 5),
  ('paused', 'Paused', 'Paused for now. Message us when you want to start again.', 'warning', false, false, 6),
  ('cancelled', 'Cancelled', 'This request was cancelled.', 'neutral', true, false, 7),
  ('rejected', 'Not accepted', 'We could not take this request. We have emailed you the reason.', 'danger', true, false, 8),
  ('trial', 'Free trial', 'Your free trial is running. Open your panel and use everything; nothing to pay until it ends.', 'success', false, true, 4),
  ('trial_ended', 'Free trial ended', 'Your free trial has ended. Pay from here to keep using it; your setup is kept.', 'warning', false, true, 4)
on conflict (key) do update set
  label = excluded.label,
  description = excluded.description,
  tone = excluded.tone,
  is_final = excluded.is_final,
  customer_can_cancel = excluded.customer_can_cancel,
  sort_order = excluded.sort_order;

-- Order status steps (same as 0003_admin.sql; needs the order statuses above)
insert into public.order_status_transitions
  (from_status, to_status, action_label, min_roles, requires_confirmed_payment, requires_reason, notify_customer_default,
   customer_note_template, sort_order)
select v.from_status, v.to_status, v.label, v.roles, v.payment, v.reason, v.notify, v.template, v.sort_order
from (values
  ('submitted', 'reviewing', 'Start review', array['support', 'admin', 'owner'], false, false, false, null, 1),
  ('submitted', 'awaiting_payment', 'Approve', array['support', 'admin', 'owner'], false, false, true,
    'Good news: your request is approved. Please pay the setup fee and first period using the details below, with your reference as the payment reference.', 2),
  ('reviewing', 'awaiting_payment', 'Approve', array['support', 'admin', 'owner'], false, false, true,
    'Good news: your request is approved. Please pay the setup fee and first period using the details below, with your reference as the payment reference.', 2),
  ('submitted', 'rejected', 'Reject', array['support', 'admin', 'owner'], false, true, true,
    'Thank you for your interest. We cannot take this request because ', 3),
  ('reviewing', 'rejected', 'Reject', array['support', 'admin', 'owner'], false, true, true,
    'Thank you for your interest. We cannot take this request because ', 3),
  ('awaiting_payment', 'setting_up', 'Start setup', array['support', 'admin', 'owner'], true, false, true,
    'Payment received, thank you. We have started setting things up.', 1),
  ('setting_up', 'active', 'Mark as live', array['support', 'admin', 'owner'], false, false, true,
    'You are live. Everything is running.', 1),
  ('active', 'paused', 'Pause', array['support', 'admin', 'owner'], false, false, true, null, 2),
  ('paused', 'active', 'Resume', array['support', 'admin', 'owner'], false, false, true, 'Welcome back. Everything is running again.', 1),
  ('submitted', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('reviewing', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('awaiting_payment', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('setting_up', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('active', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('paused', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('trial', 'trial_ended', 'End trial now', array['admin', 'owner'], false, false, true, null, 1),
  ('trial', 'active', 'Activate (paid)', array['admin', 'owner'], true, false, true, 'Thank you. Your plan is active.', 2),
  ('trial', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('trial_ended', 'active', 'Activate (paid)', array['support', 'admin', 'owner'], true, false, true, 'Thank you. Your plan is active again.', 1),
  ('trial_ended', 'cancelled', 'Cancel', array['support', 'admin', 'owner'], false, false, true, null, 9),
  ('trial', 'setting_up', 'Start setup (paid)', array['admin', 'owner'], true, false, true, null, 3),
  ('trial_ended', 'setting_up', 'Start setup (paid)', array['support', 'admin', 'owner'], true, false, true, null, 2)
) as v (from_status, to_status, label, roles, payment, reason, notify, template, sort_order)
where exists (select 1 from public.order_statuses where key = v.from_status)
  and exists (select 1 from public.order_statuses where key = v.to_status)
on conflict (from_status, to_status) do nothing;


-- -----------------------------------------------------------------------------
-- Products
-- -----------------------------------------------------------------------------

insert into public.products (
  slug, code, name, short_name, tagline, description, icon, color_light, color_dark,
  color_soft_light, color_soft_dark, status, page_slug, panel_url, panel_live, sort_order
) values
  (
    'lingo', 'LNG', 'Retexia Lingo', 'Lingo',
    'Your WhatsApp answers customers in seconds',
    'Lingo answers your customers on WhatsApp, day and night. It knows your prices, stock and opening hours, speaks English, Sinhala, Tamil and Singlish, and hands the chat to you when a person is needed.',
    'message-circle', '#0b7565', '#3fd3bc', '#d7f1ec', '#0f2f2a',
    'live', 'lingo', 'https://lingo.retexia.com', true, 1
  ),
  (
    'post', 'PST', 'Retexia Post', 'Post',
    'Your social media runs itself',
    'Every day Post prepares posts in your brand for Facebook and Instagram. Edit or skip anything you like; the rest is published on time.',
    'calendar-clock', '#ad2a5e', '#ff7fae', '#f8dde8', '#3a1424',
    'live', 'post', 'https://post.retexia.com', true, 2
  )
on conflict (slug) do update set
  code = excluded.code,
  name = excluded.name,
  short_name = excluded.short_name,
  tagline = excluded.tagline,
  description = excluded.description,
  icon = excluded.icon,
  color_light = excluded.color_light,
  color_dark = excluded.color_dark,
  color_soft_light = excluded.color_soft_light,
  color_soft_dark = excluded.color_soft_dark,
  status = excluded.status,
  page_slug = excluded.page_slug,
  panel_url = excluded.panel_url,
  panel_live = excluded.panel_live,
  sort_order = excluded.sort_order;

insert into public.product_features (id, product_id, icon, title, description, sort_order)
select md5('retexia:feature:' || p.slug || ':' || f.n)::uuid, p.id, f.icon, f.title, f.description, f.n
from public.products p
join (values
  ('lingo', 1, 'tags', 'Answers prices, stock and hours', 'Customers ask "price ekka?" and get the right answer in seconds, straight from your product list.'),
  ('lingo', 2, 'languages', 'Speaks your customers'' language', 'English, Sinhala, Tamil and Singlish. Lingo replies in the language the customer writes in.'),
  ('lingo', 3, 'hand-helping', 'Hands hard chats to you', 'When a chat needs a person, Lingo lets the customer know and passes it to you.'),
  ('lingo', 4, 'clock', 'Works 24/7', 'Late-night questions get answered too, so you wake up to orders instead of unread messages.'),
  ('lingo', 5, 'clipboard-list', 'Captures orders and leads', 'Names, numbers and what each customer wants are saved for you to follow up.'),
  ('lingo', 6, 'wrench', 'Set up by us', 'Tell us about your business. We build it, test it and switch it on. No tech skills needed.')
) as f (slug, n, icon, title, description) on f.slug = p.slug
on conflict (id) do update set
  icon = excluded.icon,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Lingo packages and their features
-- -----------------------------------------------------------------------------

insert into public.packages (
  product_id, slug, name, tagline, price_monthly, price_yearly, setup_fee, badge, is_featured,
  cta_label, fine_print, is_active, sort_order
)
select p.id, v.slug, v.name, v.tagline, v.monthly, v.yearly, v.setup, v.badge, v.featured, v.cta,
       'WhatsApp marketing message fees charged by Meta are billed at cost. Yearly plans include 2 months free.',
       true, v.sort_order
from public.products p
join (values
  ('core', 'Lingo Core', 'Your WhatsApp, answering by itself', 6900.00, 69000.00, 9900.00, null, false, 'Choose Core', 1),
  ('pro', 'Lingo Pro', 'Your own assistant, with automations', 14900.00, 149000.00, 19900.00, 'Most popular', true, 'Choose Pro', 2),
  ('supreme', 'Lingo Supreme', 'Fully custom, for growing businesses', 34900.00, 349000.00, 49900.00, null, false, 'Choose Supreme', 3)
) as v (slug, name, tagline, monthly, yearly, setup, badge, featured, cta, sort_order) on true
where p.slug = 'lingo'
on conflict (product_id, slug) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  price_monthly = excluded.price_monthly,
  price_yearly = excluded.price_yearly,
  setup_fee = excluded.setup_fee,
  badge = excluded.badge,
  is_featured = excluded.is_featured,
  cta_label = excluded.cta_label,
  fine_print = excluded.fine_print,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

insert into public.package_features (id, package_id, label, included, sort_order)
select md5('retexia:package-feature:lingo:' || f.pkg || ':' || f.n)::uuid, pk.id, f.label, f.included, f.n
from public.packages pk
join public.products p on p.id = pk.product_id and p.slug = 'lingo'
join (values
  ('core', 1, '1 WhatsApp Business number', true),
  ('core', 2, 'Answers prices, stock, opening hours and delivery questions', true),
  ('core', 3, 'Up to 50 products or 15 services', true),
  ('core', 4, 'Replies in English, Sinhala, Tamil and Singlish', true),
  ('core', 5, 'Up to 1,000 customer chats a month', true),
  ('core', 6, 'Hands tricky chats over to you', true),
  ('core', 7, 'Monthly chat report', true),
  ('core', 8, 'Email support', true),
  ('core', 9, 'Custom name and tone', false),
  ('core', 10, 'Automations', false),
  ('pro', 1, 'Everything in Core', true),
  ('pro', 2, 'Custom name, tone and greeting', true),
  ('pro', 3, 'Up to 300 products or 50 services', true),
  ('pro', 4, 'Product list synced from Google Sheets', true),
  ('pro', 5, '2 automations of your choice, like orders to Google Sheets or appointment booking', true),
  ('pro', 6, 'Up to 3,000 chats a month', true),
  ('pro', 7, 'Chat history in your Lingo panel', true),
  ('pro', 8, 'Priority WhatsApp support', true),
  ('supreme', 1, 'Everything in Pro', true),
  ('supreme', 2, 'Fully custom replies, flows and rules', true),
  ('supreme', 3, 'Unlimited products and services (fair use)', true),
  ('supreme', 4, '10 automations: orders, bookings, payment reminders, follow-ups and more', true),
  ('supreme', 5, 'Connect your website, POS or online store', true),
  ('supreme', 6, 'Up to 3 WhatsApp numbers', true),
  ('supreme', 7, 'Up to 10,000 chats a month', true),
  ('supreme', 8, 'Monthly review call', true),
  ('supreme', 9, 'Same-day support', true)
) as f (pkg, n, label, included) on f.pkg = pk.slug
on conflict (id) do update set
  label = excluded.label,
  included = excluded.included,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Lingo onboarding form
-- -----------------------------------------------------------------------------

insert into public.forms (slug, product_id, title, description, submit_label, success_title, success_message, version)
select 'lingo-onboarding', p.id,
  'Set up your Lingo',
  'Tell us about your business. It takes about ten minutes. Your answers are saved on this device, so you can come back later.',
  'Submit request',
  'Request received',
  'Thank you. We will review your details and message you within one working day.',
  1
from public.products p where p.slug = 'lingo'
on conflict (slug) do update set
  product_id = excluded.product_id,
  title = excluded.title,
  description = excluded.description,
  submit_label = excluded.submit_label,
  success_title = excluded.success_title,
  success_message = excluded.success_message;

update public.products
   set onboarding_form_id = (select id from public.forms where slug = 'lingo-onboarding')
 where slug = 'lingo';

insert into public.form_steps (id, form_id, step_number, title, description, sort_order)
select md5('retexia:form:lingo-onboarding:step:' || s.n)::uuid, f.id, s.n, s.title, s.description, s.n
from public.forms f
join (values
  (1, 'About your business', 'The basics, so we know who Lingo is talking for.'),
  (2, 'What Lingo will talk about', 'What you sell and what customers usually ask.'),
  (3, 'WhatsApp and contact', 'Your number, and how we reach you during setup.')
) as s (n, title, description) on true
where f.slug = 'lingo-onboarding'
on conflict (id) do update set
  form_id = excluded.form_id,
  step_number = excluded.step_number,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order;

insert into public.form_fields (
  id, step_id, form_id, key, label, type, placeholder, help_text, options, required, min, max,
  default_value, show_if, width, prefill_from, sort_order
)
select
  md5('retexia:form:lingo-onboarding:field:' || v.key)::uuid,
  md5('retexia:form:lingo-onboarding:step:' || v.step)::uuid,
  f.id, v.key, v.label, v.type, v.placeholder, v.help_text, v.options::jsonb, v.required,
  v.min, v.max, v.default_value, v.show_if::jsonb, v.width, v.prefill_from, v.sort_order
from public.forms f
join (values
  -- Step 1: About your business
  (1, 'business_name', 'Business name', 'text', 'Nimali Fashion', null, '[]', true, 2, 120, null, null, 'full', 'profile.business_name', 1),
  (1, 'business_type', 'What does your business do?', 'radio_cards', null, null,
    '[{"value":"products","label":"We sell products","description":"Clothes, food, electronics, anything you deliver or hand over."},{"value":"services","label":"We offer services","description":"Appointments, classes, repairs, tours and the like."},{"value":"both","label":"Both","description":"You sell products and offer services."}]',
    true, null, null, null, null, 'full', null, 2),
  (1, 'industry', 'Industry', 'select', 'Choose one', null,
    '[{"value":"clothing","label":"Clothing and fashion"},{"value":"food","label":"Food and restaurants"},{"value":"electronics","label":"Electronics and mobile"},{"value":"beauty","label":"Beauty and salon"},{"value":"health","label":"Health and clinics"},{"value":"education","label":"Education and tuition"},{"value":"travel","label":"Travel and tourism"},{"value":"real_estate","label":"Real estate"},{"value":"hardware","label":"Hardware and building"},{"value":"other","label":"Other"}]',
    true, null, null, null, null, 'half', null, 3),
  (1, 'industry_other', 'Your industry', 'text', 'Pet shop', null, '[]', true, 2, 80, null, '{"field":"industry","equals":"other"}', 'half', null, 4),
  (1, 'city', 'City', 'text', 'Colombo', 'Where your business is based.', '[]', true, 2, 80, null, null, 'half', null, 5),
  (1, 'online_link', 'Website or social page', 'url', 'https://facebook.com/yourpage', 'Website, Facebook or Instagram page, so we can learn your business faster.', '[]', false, null, 300, null, null, 'half', null, 6),

  -- Step 2: What Lingo will talk about
  (2, 'products_description', 'What do you sell?', 'textarea', 'Women''s dresses, sarees and accessories', null, '[]', true, 5, 1000, null, '{"field":"business_type","in":["products","both"]}', 'full', null, 1),
  (2, 'product_count', 'How many products?', 'select', 'Choose one', null,
    '[{"value":"1-20","label":"1–20"},{"value":"21-50","label":"21–50"},{"value":"51-300","label":"51–300"},{"value":"300+","label":"More than 300"}]',
    true, null, null, null, '{"field":"business_type","in":["products","both"]}', 'half', null, 2),
  (2, 'product_info_location', 'Where is your product list today?', 'select', 'Choose one', null,
    '[{"value":"sheet","label":"Google Sheet or Excel"},{"value":"website","label":"My website"},{"value":"social","label":"Facebook or Instagram"},{"value":"memory","label":"Only in my head"},{"value":"other","label":"Other"}]',
    false, null, null, null, '{"field":"business_type","in":["products","both"]}', 'half', null, 3),
  (2, 'delivery', 'Delivery', 'radio', null, null,
    '[{"value":"island_wide","label":"Island-wide delivery"},{"value":"local","label":"Only in my area"},{"value":"pickup","label":"Pickup only"}]',
    false, null, null, null, '{"field":"business_type","in":["products","both"]}', 'full', null, 4),
  (2, 'services_description', 'What services do you offer?', 'textarea', 'Haircuts, bridal dressing, facials', null, '[]', true, 5, 1000, null, '{"field":"business_type","in":["services","both"]}', 'full', null, 5),
  (2, 'service_count', 'How many services?', 'select', 'Choose one', null,
    '[{"value":"1-5","label":"1–5"},{"value":"6-15","label":"6–15"},{"value":"16-50","label":"16–50"},{"value":"50+","label":"More than 50"}]',
    true, null, null, null, '{"field":"business_type","in":["services","both"]}', 'half', null, 6),
  (2, 'takes_bookings', 'Do customers book appointments?', 'toggle', null, 'Turn on if customers book a time with you.', '[]', false, null, null, 'false', '{"field":"business_type","in":["services","both"]}', 'half', null, 7),
  (2, 'languages', 'Which languages do your customers write in?', 'checkbox_group', null, 'Pick all that apply.',
    '[{"value":"english","label":"English"},{"value":"sinhala","label":"Sinhala"},{"value":"tamil","label":"Tamil"},{"value":"singlish","label":"Singlish"}]',
    true, 1, null, null, null, 'full', null, 8),
  (2, 'daily_messages', 'How many messages do you get a day?', 'select', 'Choose one', null,
    '[{"value":"lt20","label":"Fewer than 20"},{"value":"20-100","label":"20–100"},{"value":"100-500","label":"100–500"},{"value":"gt500","label":"More than 500"}]',
    true, null, null, null, null, 'half', null, 9),
  (2, 'top_questions', 'What do customers ask most?', 'textarea', 'Price ekka? Delivery thiyenawada? Size M available da?', 'Write them the way customers do. This helps us most.', '[]', true, 5, 2000, null, null, 'full', null, 10),

  -- Step 3: WhatsApp and contact
  (3, 'whatsapp_number', 'WhatsApp number', 'phone', '+94 77 123 4567', 'The number your customers message today.', '[]', true, null, null, null, null, 'half', 'profile.whatsapp', 1),
  (3, 'whatsapp_type', 'Which WhatsApp is it on?', 'radio_cards', null, null,
    '[{"value":"business_app","label":"WhatsApp Business app","description":"The green app with the B icon."},{"value":"personal","label":"Normal WhatsApp","description":"The regular WhatsApp app."},{"value":"new","label":"I will get a new number","description":"We will help you set it up."}]',
    true, null, null, null, null, 'full', null, 2),
  (3, 'handover', 'When should Lingo hand the chat to you?', 'select', 'Choose one', null,
    '[{"value":"order","label":"When the customer wants to order"},{"value":"unknown","label":"When it can''t answer"},{"value":"person","label":"When the customer asks for a person"},{"value":"never","label":"Never, Lingo handles everything"}]',
    true, null, null, null, null, 'full', null, 3),
  (3, 'contact_name', 'Your name', 'text', 'Nimali Perera', null, '[]', true, 2, 120, null, null, 'half', 'profile.full_name', 4),
  (3, 'contact_phone', 'Your phone number', 'phone', '+94 77 123 4567', 'We call or message you here during setup.', '[]', true, null, null, null, null, 'half', 'profile.phone', 5),
  (3, 'best_time', 'Best time to reach you', 'select', 'Choose one', null,
    '[{"value":"morning","label":"Morning"},{"value":"afternoon","label":"Afternoon"},{"value":"evening","label":"Evening"},{"value":"any","label":"Any time"}]',
    false, null, null, null, null, 'half', null, 6),
  (3, 'notes', 'Anything else we should know?', 'textarea', 'Special offers, busy seasons, anything that helps.', null, '[]', false, null, 2000, null, null, 'full', null, 7),
  (3, 'agree', 'I agree to the [Terms](/terms) and [Privacy policy](/privacy)', 'checkbox', null, null, '[]', true, null, null, null, null, 'full', null, 8)
) as v (step, key, label, type, placeholder, help_text, options, required, min, max, default_value, show_if, width, prefill_from, sort_order) on true
where f.slug = 'lingo-onboarding'
on conflict (id) do update set
  step_id = excluded.step_id,
  key = excluded.key,
  label = excluded.label,
  type = excluded.type,
  placeholder = excluded.placeholder,
  help_text = excluded.help_text,
  options = excluded.options,
  required = excluded.required,
  min = excluded.min,
  max = excluded.max,
  default_value = excluded.default_value,
  show_if = excluded.show_if,
  width = excluded.width,
  prefill_from = excluded.prefill_from,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Services (home page)
-- -----------------------------------------------------------------------------

insert into public.services (id, title, description, icon, sort_order)
select md5('retexia:service:' || v.n)::uuid, v.title, v.description, v.icon, v.n
from (values
  (1, 'WhatsApp chatbots', 'Your customers get answers on WhatsApp any time, even while you sleep.', 'message-circle'),
  (2, 'Social media automation', 'Your posts go out on time, every time, without you opening the app.', 'calendar-clock'),
  (3, 'Business automations', 'Orders, bookings and reminders move by themselves, so you stop copying and pasting.', 'workflow'),
  (4, 'Websites', 'A fast, clear website that tells people what you do and how to buy.', 'globe'),
  (5, 'Mobile apps', 'An app your customers keep on their phone to order, book or check in.', 'smartphone'),
  (6, 'Digital marketing', 'Ads and content that bring the right people to your shop, online and off.', 'megaphone')
) as v (n, title, description, icon)
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  icon = excluded.icon,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Navigation
-- -----------------------------------------------------------------------------

insert into public.navigation_items (id, location, label, href, kind, open_in_new_tab, sort_order)
select md5('retexia:nav:' || v.location || ':' || v.n)::uuid, v.location, v.label, v.href, v.kind, false, v.n
from (values
  ('header', 1, 'Products', null, 'products_menu'),
  ('header', 2, 'Services', '/#services', 'link'),
  ('header', 3, 'About', '/#about', 'link'),
  ('header', 4, 'Contact', '/contact', 'link'),
  ('header', 5, 'Get started', '/lingo#pricing', 'button'),
  ('footer_products', 1, 'Products', null, 'products_menu'),
  ('footer_products', 2, 'All products', '/products', 'link'),
  ('footer_company', 1, 'About', '/#about', 'link'),
  ('footer_company', 2, 'Services', '/#services', 'link'),
  ('footer_company', 3, 'Contact', '/contact', 'link'),
  ('footer_legal', 1, 'Privacy policy', '/privacy', 'link'),
  ('footer_legal', 2, 'Terms of service', '/terms', 'link')
) as v (location, n, label, href, kind)
on conflict (id) do update set
  location = excluded.location,
  label = excluded.label,
  href = excluded.href,
  kind = excluded.kind,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- FAQs
-- -----------------------------------------------------------------------------

insert into public.faqs (id, product_id, question, answer, sort_order)
select md5('retexia:faq:' || v.scope || ':' || v.n)::uuid,
       (select id from public.products where slug = v.scope),
       v.question, v.answer, v.n
from (values
  ('general', 1, 'Who is Retexia for?', 'Small and growing businesses in Sri Lanka that sell or take bookings through WhatsApp and social media: shops, salons, clinics, tutors, restaurants and many more.'),
  ('general', 2, 'Do I need technical skills?', 'No. We set everything up for you, test it and show you how it works. If you can use WhatsApp, you can use Retexia.'),
  ('general', 3, 'How do I pay?', 'Once we have reviewed your details, we send you a quote and payment details. Setup starts when the first payment is received.'),
  ('general', 4, 'Can you build something custom?', 'Yes. Tell us what you need on the [contact page](/contact) or on WhatsApp, and we will suggest the simplest way to do it.'),
  ('general', 5, 'Where is my data kept?', 'Your account and business details are stored securely with Supabase, a trusted cloud database. We only use your data to run the service. Read our [privacy policy](/privacy) for the details.'),
  ('lingo', 1, 'Do I need a new WhatsApp number?', 'Usually not. You can keep the number your customers already know. We move it to the official WhatsApp Business Platform during setup and explain every step first. You can also start with a new number if you prefer.'),
  ('lingo', 2, 'What happens when Lingo cannot answer?', 'It tells the customer that a person will reply soon and alerts you, so you can take over the chat.'),
  ('lingo', 3, 'Can Lingo take orders?', 'Yes. Lingo collects the customer''s name, address, phone number and what they want, then passes the order to you. With **Pro** and **Supreme**, orders can go straight into a Google Sheet or your own system.'),
  ('lingo', 4, 'How long does setup take?', 'Most businesses are live within one to three working days after payment, depending on how many products or services you have.'),
  ('lingo', 5, 'What are the Meta fees?', 'Meta, the company behind WhatsApp, charges small fees for some messages, such as marketing messages you send first. Replies to customers who message you are usually free. Any Meta fees are billed at cost, with no markup.'),
  ('lingo', 6, 'Can I change my plan later?', 'Yes. Move up or down at any time. Message us and we will switch it from your next billing date.'),
  ('lingo', 7, 'Can I cancel?', 'Yes. You can cancel a request any time before setup starts from your account. After that, message us and we will stop it before your next billing date.')
) as v (scope, n, question, answer)
on conflict (id) do update set
  product_id = excluded.product_id,
  question = excluded.question,
  answer = excluded.answer,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- Pages
-- -----------------------------------------------------------------------------

insert into public.pages (slug, title, seo_title, seo_description, product_id, is_published, show_in_sitemap) values
  ('', 'Home', 'Retexia · Simple tools for busy businesses', 'Ready-made tools for Sri Lankan small businesses, set up for you. Your WhatsApp answers customers by itself, and we build websites, apps and automations too.', null, true, true),
  ('lingo', 'Retexia Lingo', 'Retexia Lingo · Your WhatsApp answers customers in seconds', 'Lingo answers your customers on WhatsApp, day and night, in English, Sinhala, Tamil and Singlish. Set up for you. Plans from LKR 6,900 a month.', (select id from public.products where slug = 'lingo'), true, true),
  ('post', 'Retexia Post', 'Retexia Post · Your social media runs itself', 'Post prepares posts in your brand for Facebook and Instagram every day and publishes them on time. Plans from LKR 5,900 a month.', (select id from public.products where slug = 'post'), true, true),
  ('products', 'Products', null, 'Ready-made tools for small businesses, set up by the Retexia team.', null, true, true),
  ('contact', 'Contact', null, 'Talk to the Retexia team about a product, a custom project or a quote. We reply within one working day.', null, true, true),
  ('privacy', 'Privacy policy', null, 'How Retexia collects, uses and protects your information.', null, true, true),
  ('terms', 'Terms of service', null, 'The terms for using the Retexia website and services.', null, true, true)
on conflict (slug) do update set
  title = excluded.title,
  seo_title = excluded.seo_title,
  seo_description = excluded.seo_description,
  product_id = excluded.product_id,
  is_published = excluded.is_published,
  show_in_sitemap = excluded.show_in_sitemap;

-- -----------------------------------------------------------------------------
-- Page sections
-- -----------------------------------------------------------------------------

insert into public.page_sections (id, page_id, type, anchor, background, eyebrow, title, highlight, subtitle, content, sort_order)
select md5('retexia:section:' || v.page || ':' || v.n)::uuid,
       (select id from public.pages where slug = v.page),
       v.type, v.anchor, v.background, v.eyebrow, v.title, v.highlight, v.subtitle, v.content::jsonb, v.n
from (values
  -- Home ------------------------------------------------------------------
  ('', 1, 'hero', null, 'surface',
    'Simple tools for busy businesses',
    'Your business answers by itself', 'itself',
    'Retexia builds simple tools that take care of the busywork. Start with Retexia Lingo: your WhatsApp replies to customers in seconds, day and night.',
    $json${
      "primary_cta": {"label": "See Retexia Lingo", "href": "/lingo"},
      "secondary_cta": {"label": "Talk to us", "href": "/contact"},
      "visual": "lingo_chat",
      "show_halo": true,
      "chat": {
        "name": "Nimali Fashion",
        "status": "Replies instantly",
        "messages": [
          {"from": "customer", "text": "Hi, me floral dress eka M size thiyenawada?", "time": "9:41 pm"},
          {"from": "business", "text": "Ow, thiyenawa. Floral midi dress, size M, Rs. 4,850. Colombo delivery Rs. 350, next day.", "time": "9:41 pm"},
          {"from": "customer", "text": "Kohomada order karanne?", "time": "9:42 pm"},
          {"from": "business", "text": "Your name, address and phone number ewanna. Cash on delivery okay.", "time": "9:42 pm"},
          {"from": "customer", "text": "ස්තූතියි", "time": "9:43 pm"},
          {"from": "business", "text": "ඔබට ස්තූතියි. We will confirm your order in the morning.", "time": "9:43 pm"}
        ]
      }
    }$json$),
  ('', 2, 'products', 'products', 'surface',
    'Products',
    'Ready-made tools, set up for you', 'set up for you',
    'Pick a tool, tell us about your business, and we switch it on. More tools are on the way.',
    '{"include_coming_soon": true, "show_status": true}'),
  ('', 3, 'services', 'services', 'sunk',
    'Services',
    'Need something made just for you?', 'just for you',
    'We also build custom websites, apps and automations for businesses with their own way of working.',
    '{"layout": "grid"}'),
  ('', 4, 'steps', 'how-we-work', 'surface',
    'How we work',
    'Three steps, then you relax', 'relax',
    null,
    $json${"items": [
      {"icon": "message-square-text", "title": "Tell us about your business", "text": "Fill in a short form or message us. It takes about ten minutes."},
      {"icon": "wrench", "title": "We set it up for you", "text": "We build it, test it with real questions and show you before it goes live."},
      {"icon": "coffee", "title": "It runs, you relax", "text": "Your tool works every day. We keep an eye on it and help when you need a change."}
    ]}$json$),
  ('', 5, 'about', 'about', 'sunk',
    'About us',
    'A Sri Lankan team that hates busywork', 'hates busywork',
    null,
    $json${
      "body": "Retexia started in Colombo with a simple idea: small businesses should not lose sales because nobody had time to reply.\n\nWe build ready-made tools that do the repetitive work for you, and we set them up ourselves, so you do not have to learn anything new. When you need something special, we build that too.",
      "stats": [
        {"value": "24/7", "label": "Replies, day and night"},
        {"value": "3", "label": "Languages, plus Singlish"},
        {"value": "1 day", "label": "Average setup time"}
      ]
    }$json$),
  ('', 6, 'testimonials', null, 'surface',
    'Customers',
    'What business owners say', 'say',
    null,
    '{}'),
  ('', 7, 'faq', 'faq', 'surface',
    'Questions',
    'Good to know', 'know',
    null,
    '{}'),
  ('', 8, 'cta', null, 'sunk',
    null,
    'Ready to stop answering the same questions?', 'same questions',
    'Tell us about your business and we will have your WhatsApp answering customers within days.',
    '{"primary_cta": {"label": "See plans and prices", "href": "/lingo#pricing"}, "secondary_cta": {"label": "Talk to us", "href": "/contact"}}'),
  ('', 9, 'contact', 'contact', 'surface',
    'Contact',
    'Talk to a real person', 'real person',
    'Ask anything. We reply within one working day, usually much sooner.',
    '{"show_form": true, "show_details": true, "show_whatsapp": true}'),

  -- Lingo -----------------------------------------------------------------
  ('lingo', 1, 'hero', null, 'surface',
    'Retexia Lingo',
    'Your WhatsApp answers customers in seconds', 'in seconds',
    'Lingo replies to your customers on WhatsApp, day and night, in English, Sinhala, Tamil or Singlish. You only step in when it matters.',
    $json${
      "primary_cta": {"label": "See plans", "href": "#pricing"},
      "secondary_cta": {"label": "Talk to us", "href": "/contact"},
      "visual": "lingo_chat",
      "show_halo": true,
      "chat": {
        "name": "Kandy Cakes",
        "status": "Replies instantly",
        "messages": [
          {"from": "customer", "text": "Hi, chocolate cake 1kg price ekka?", "time": "10:12 pm"},
          {"from": "business", "text": "Chocolate fudge 1kg is Rs. 3,900. Kandy town delivery is free for orders above Rs. 3,000.", "time": "10:12 pm"},
          {"from": "customer", "text": "Sunday ta ganna puluwanda?", "time": "10:13 pm"},
          {"from": "business", "text": "Ow. Sunday 10 am to 6 pm pickup or delivery. Name eka saha time eka ewanna, mama order eka save karannam.", "time": "10:13 pm"},
          {"from": "customer", "text": "Amaya, 4 pm. Thank you", "time": "10:14 pm"},
          {"from": "business", "text": "Done, Amaya. Chocolate fudge 1kg for Sunday 4 pm. The owner will confirm by morning.", "time": "10:14 pm"}
        ]
      }
    }$json$),
  ('lingo', 2, 'features', 'features', 'surface',
    'What you get',
    'Answers, orders and leads, all by itself', 'by itself',
    null,
    '{"source": "product", "columns": 3}'),
  ('lingo', 3, 'steps', 'setup', 'sunk',
    'Setup',
    'Live in three simple steps', 'three simple steps',
    null,
    $json${"items": [
      {"icon": "clipboard-list", "title": "Choose a plan and tell us about you", "text": "A short form about what you sell and what customers ask. About ten minutes."},
      {"icon": "wrench", "title": "We build and test your Lingo", "text": "We load your products and prices, teach it your answers and test it with real questions."},
      {"icon": "circle-check", "title": "Switch on and relax", "text": "We connect your WhatsApp number. Lingo starts answering, and you get a monthly report."}
    ]}$json$),
  ('lingo', 4, 'pricing', 'pricing', 'surface',
    'Pricing',
    'Simple plans, no surprises', 'no surprises',
    'Pay monthly, or pay yearly and get two months free. Every plan includes setup by our team.',
    '{"product_slug": "lingo", "show_yearly_toggle": true}'),
  ('lingo', 5, 'testimonials', null, 'surface',
    'Customers',
    'What Lingo customers say', 'say',
    null,
    '{"product_slug": "lingo"}'),
  ('lingo', 6, 'faq', 'faq', 'sunk',
    'Questions',
    'Questions about Lingo', 'Lingo',
    null,
    '{"product_slug": "lingo"}'),
  ('lingo', 7, 'cta', null, 'surface',
    null,
    'Let your WhatsApp do the talking', 'do the talking',
    'Pick a plan today. We will be in touch within one working day.',
    '{"primary_cta": {"label": "Choose a plan", "href": "#pricing"}, "secondary_cta": {"label": "Message us on WhatsApp", "href": "whatsapp:"}}'),

  -- Products --------------------------------------------------------------
  ('products', 1, 'hero', null, 'surface',
    'Products',
    'Tools that take work off your plate', 'off your plate',
    'Ready-made, set up by our team, and priced for small businesses.',
    '{"visual": "none", "size": "small", "show_halo": false}'),
  ('products', 2, 'products', null, 'surface',
    null, null, null, null,
    '{"include_coming_soon": true, "show_status": true}'),
  ('products', 3, 'cta', null, 'sunk',
    null,
    'Need something that is not here?', 'not here',
    'We build custom websites, apps and automations too.',
    '{"primary_cta": {"label": "Talk to us", "href": "/contact"}}'),

  -- Contact ---------------------------------------------------------------
  ('contact', 1, 'contact', null, 'surface',
    'Contact',
    'Talk to a real person', 'real person',
    'Questions about a product, a custom project or a quote. We reply within one working day.',
    '{"show_form": true, "show_details": true, "show_whatsapp": true}'),

  -- Privacy ---------------------------------------------------------------
  ('privacy', 1, 'rich_text', null, 'surface',
    'Legal',
    'Privacy policy', null,
    'Last updated: 2 October 2026',
    $json${"body": "This policy explains what information Retexia collects, why we collect it and how we keep it safe. If anything is unclear, email us at hello@retexia.com.\n\n## Who we are\n\nRetexia is a Sri Lankan business that sells ready-made digital tools, such as Retexia Lingo, and builds custom websites, apps and automations. In this policy, \"we\" and \"us\" mean Retexia.\n\n## What we collect\n\n- **Account details:** your name, email address and password (stored only in encrypted form).\n- **Profile and business details:** phone and WhatsApp numbers, business name, and the answers you give in our onboarding forms.\n- **Messages you send us:** through the contact form, the waitlist, email or WhatsApp.\n- **WhatsApp messages processed for the service:** when a product like Retexia Lingo runs on your WhatsApp number, the messages your customers send and the replies are processed so the service can work, and kept for reports and chat history as described in your plan.\n- **Basic technical data:** such as browser type and pages visited, to keep the site secure and working.\n\n## How we use it\n\n- To create and manage your account.\n- To set up, run and support the products you order.\n- To reply to your questions and send you updates about your orders.\n- To send product news, only if you agreed to it. You can stop these at any time.\n- To keep our services secure and to meet legal duties.\n\nWe do not sell your information.\n\n## Where it is stored\n\nYour data is stored with Supabase, a cloud database provider, and our website is hosted by Vercel. These providers may store data outside Sri Lanka. We choose providers with strong security and only share what they need to run the service. WhatsApp messages also pass through Meta's WhatsApp Business Platform.\n\n## How long we keep it\n\nWe keep account and order information while your account is open and for as long as the law requires afterwards (for example, for tax records). Chat data for a product is deleted within 90 days after the service ends, unless you ask us to delete it sooner.\n\n## Your choices and rights\n\nYou can see and update your profile in your account. You can ask us for a copy of your data, to correct it, or to delete it, by emailing hello@retexia.com. We will reply within 30 days.\n\n## Security\n\nWe use encrypted connections, access controls and row-level security in our database so each customer can only see their own information.\n\n## Changes\n\nIf we change this policy in a way that matters, we will tell you by email or on this page before the change takes effect.\n\n## Contact\n\nRetexia, Colombo, Sri Lanka. Email: hello@retexia.com"}$json$),

  -- Terms -----------------------------------------------------------------
  ('terms', 1, 'rich_text', null, 'surface',
    'Legal',
    'Terms of service', null,
    'Last updated: 2 October 2026',
    $json${"body": "These terms apply when you use the Retexia website or any Retexia product. By creating an account or placing an order, you agree to them.\n\n## Your account\n\nYou need an account to order a product. Keep your login details safe and tell us straight away if you think someone else has used your account. You are responsible for what happens in your account.\n\n## Orders and setup\n\nWhen you submit a request, we review it and may ask you questions. We can accept or decline a request. Once accepted, we send you the price and payment details. Setup starts after the first payment is received.\n\n## Prices and payment\n\nPrices are shown in Sri Lankan rupees (LKR) unless stated otherwise. Monthly plans are billed every month, yearly plans every year. The setup fee is paid once. Fees charged by third parties, such as Meta for WhatsApp messages, are billed at cost. We will tell you at least 30 days before we change the price of an active plan.\n\n## Cancelling\n\nYou can cancel a request from your account before setup starts. After that, message us and we will stop the service before your next billing date. Setup fees are not refundable once setup has started. Amounts already paid for the current billing period are not refunded.\n\n## Using the products fairly\n\nYou agree not to use Retexia products to send spam, to mislead people, or to break the law or WhatsApp's and Meta's rules. We may pause a service that is used this way.\n\n## Your content\n\nYou keep ownership of your business information, product lists and messages. You allow us to use them only to provide the service to you.\n\n## Availability\n\nWe work hard to keep every product running, but we cannot promise it will never be interrupted, for example when WhatsApp or another provider has a problem. We will tell you about planned maintenance in advance.\n\n## Limits of our responsibility\n\nAs far as the law allows, our total responsibility to you is limited to the amount you paid us in the three months before the problem happened. We are not responsible for lost profits or indirect losses.\n\n## Changes to these terms\n\nWe may update these terms. If a change matters, we will tell you by email or on this page before it takes effect.\n\n## Law\n\nThese terms are governed by the laws of Sri Lanka.\n\n## Contact\n\nQuestions about these terms? Email hello@retexia.com."}$json$)
) as v (page, n, type, anchor, background, eyebrow, title, highlight, subtitle, content)
on conflict (id) do update set
  page_id = excluded.page_id,
  type = excluded.type,
  anchor = excluded.anchor,
  background = excluded.background,
  eyebrow = excluded.eyebrow,
  title = excluded.title,
  highlight = excluded.highlight,
  subtitle = excluded.subtitle,
  content = excluded.content,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- UI strings (site_strings). Generated from the t(key, fallback) calls in the
-- app; edit value in the table editor to change the text on the site.
-- -----------------------------------------------------------------------------

-- @strings:start
insert into public.site_strings (key, value, description) values
  ('account.delete.button', 'Delete my account', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.cancelled', 'Your account stays. The deletion request is cancelled.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.delete.confirm', 'Delete my account', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.confirm_text', 'Your products stop working and everything in your account is deleted. This can''t be undone once we''ve done it.', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.confirm_title', 'Delete your account?', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.keep', 'Keep my account', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.pending', 'You asked us to delete your account on {date}. We''ll email you when it''s done.', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.reason', 'Why are you leaving?', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.reason_hint', 'Helps us do better.', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.requested', 'We got your request. We''ll delete your account and email you when it''s done.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.delete.text', 'The Retexia team deletes your account and everything in it: your profile, requests, receipts and your products'' data. You can change your mind until it''s done.', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.delete.title', 'Delete my account', 'Used in apps/web/components/account/delete-account.tsx'),
  ('account.email_changed', 'Your email address was updated.', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.empty.action', 'Browse products', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.empty.text', 'Pick a tool and we will set it up for you. It takes about ten minutes to get started.', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.empty.title', 'You have no products yet', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.filter.active', 'Active', 'Used in apps/web/components/account/orders-filter.tsx'),
  ('account.filter.all', 'All', 'Used in apps/web/components/account/orders-filter.tsx'),
  ('account.filter.closed', 'Closed', 'Used in apps/web/components/account/orders-filter.tsx'),
  ('account.filter.empty', 'Nothing here right now.', 'Used in apps/web/app/(site)/account/products/page.tsx'),
  ('account.filter.in_progress', 'In progress', 'Used in apps/web/components/account/orders-filter.tsx'),
  ('account.filter.label', 'Filter requests', 'Used in apps/web/components/account/orders-filter.tsx'),
  ('account.help.text', 'Message us any time. A real person will reply.', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.help.title', 'Need a hand?', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.nav.browse', 'Browse products', 'Used in apps/web/components/account/account-nav.tsx'),
  ('account.nav.label', 'Account', 'Used in apps/web/components/account/account-nav.tsx'),
  ('account.nav.overview', 'Overview', 'Used in apps/web/components/account/account-nav.tsx'),
  ('account.nav.products', 'My products', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('account.nav.profile', 'Profile', 'Used in apps/web/components/account/account-nav.tsx'),
  ('account.nav.security', 'Security', 'Used in apps/web/components/account/account-nav.tsx'),
  ('account.overview.explore', 'Explore more products', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.overview.greeting', 'Hello, {name}', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.overview.subtitle', 'Your products, requests and details in one place.', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.overview.title', 'Your account', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.overview.your_products', 'Your products', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.password_updated', 'Your password was updated.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.products.subtitle', 'Every request and subscription, grouped by product.', 'Used in apps/web/app/(site)/account/products/page.tsx'),
  ('account.products.title', 'My products', 'Used in apps/web/app/(site)/account/products/page.tsx'),
  ('account.profile_incomplete.action', 'Add details', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.profile_incomplete.text', 'Add your phone number and business name so we can set things up faster.', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.profile_incomplete.title', 'Complete your profile', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('account.profile.avatar_hint', 'Your initials are used as your avatar.', 'Used in apps/web/components/account/profile-form.tsx'),
  ('account.profile.change_email', 'Change email', 'Used in apps/web/app/(site)/account/profile/page.tsx'),
  ('account.profile.email_note', 'You sign in with {email}.', 'Used in apps/web/app/(site)/account/profile/page.tsx'),
  ('account.profile.marketing', 'Email me about new products and offers', 'Used in apps/web/components/account/profile-form.tsx'),
  ('account.profile.marketing_hint', 'A few emails a year. Unsubscribe any time.', 'Used in apps/web/components/account/profile-form.tsx'),
  ('account.profile.save', 'Save changes', 'Used in apps/web/components/account/profile-form.tsx'),
  ('account.profile.saved', 'Your profile is saved.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.profile.subtitle', 'We use these details to set up your products and reach you.', 'Used in apps/web/app/(site)/account/profile/page.tsx'),
  ('account.profile.title', 'Profile', 'Used in apps/web/app/(site)/account/profile/page.tsx'),
  ('account.profile.whatsapp', 'WhatsApp number', 'Used in apps/web/components/account/profile-form.tsx'),
  ('account.security.change_email', 'Change email', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.change_password', 'Change password', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.email_current', 'You sign in with {email}.', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.email_sent', 'Check both your old and new inbox. Open the links we sent to confirm the change.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.security.email_taken', 'That email is already used by another account.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.security.email_title', 'Email address', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.new_email', 'New email', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.password_title', 'Password', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.reauth', 'For your safety, sign out and sign in again, then change your password.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.security.same_email', 'That is already your email address', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.sessions_text', 'Signed in on a shared or lost device? Sign out everywhere, including here.', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.sessions_title', 'Devices', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.sign_out_all', 'Sign out everywhere', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.sign_out_all_text', 'You will need to sign in again on each device, including this one.', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.sign_out_all_title', 'Sign out on every device?', 'Used in apps/web/components/account/security-forms.tsx'),
  ('account.security.signed_out', 'You are signed out on every device.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('account.security.subtitle', 'Your sign-in details and devices.', 'Used in apps/web/app/(site)/account/security/page.tsx'),
  ('account.security.title', 'Security', 'Used in apps/web/app/(site)/account/security/page.tsx'),
  ('auth.back_to_site', 'Back to site', 'Used in apps/web/app/(auth)/layout.tsx'),
  ('auth.confirm_password', 'Confirm password', 'Used in apps/web/components/account/security-forms.tsx'),
  ('auth.email', 'Email', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.error.email_not_confirmed', 'Please confirm your email first. Check your inbox for our link.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.generic', 'Something went wrong. Please try again.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.invalid_credentials', 'That email or password doesn''t match. Try again or reset your password.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.link_expired', 'That link has expired. Ask for a new one.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.link_invalid', 'That link has expired or was already used. Please try again.', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.error.name', 'Enter your full name', 'Used in apps/web/components/account/profile-form.tsx'),
  ('auth.error.password_letters', 'Use letters and numbers', 'Used in apps/web/components/account/security-forms.tsx'),
  ('auth.error.password_mismatch', 'The passwords don''t match', 'Used in apps/web/components/account/security-forms.tsx'),
  ('auth.error.password_required', 'Enter your password', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.error.password_short', 'Use at least 8 characters', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('auth.error.rate_limited', 'Too many attempts. Please wait a minute and try again.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.same_password', 'Your new password must be different from the old one.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.signup_disabled', 'New sign-ups are paused right now. Please contact us.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.user_exists', 'An account with this email already exists. Sign in instead.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.error.weak_password', 'Choose a stronger password: at least 8 characters, with letters and numbers.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.forgot.back', 'Back to sign in', 'Used in apps/web/app/(auth)/forgot-password/page.tsx'),
  ('auth.forgot.meta', 'Get an email with a link to choose a new Retexia password.', 'Used in apps/web/app/(auth)/forgot-password/page.tsx'),
  ('auth.forgot.sent', 'If that email has an account, we have sent a link to reset your password.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.forgot.submit', 'Send reset link', 'Used in apps/web/components/auth/password-forms.tsx'),
  ('auth.forgot.subtitle', 'Enter your email and we will send you a link to choose a new password.', 'Used in apps/web/app/(auth)/forgot-password/page.tsx'),
  ('auth.forgot.title', 'Reset your password', 'Used in apps/web/app/(auth)/forgot-password/page.tsx'),
  ('auth.full_name', 'Full name', 'Used in apps/web/components/account/profile-form.tsx'),
  ('auth.google', 'Continue with Google', 'Used in apps/web/components/auth/google-button.tsx'),
  ('auth.login.create_account', 'Create an account', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.login.forgot', 'Forgot your password?', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.login.meta', 'Sign in to your Retexia account to see your products, payments and settings.', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.login.no_account', 'New to {site}?', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.login.setup_note', 'Sign in to set up {name}', 'Used in apps/web/components/auth/auth-context.ts'),
  ('auth.login.submit', 'Sign in', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.login.subtitle', 'Welcome back. Sign in to see your products and requests.', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.login.title', 'Sign in', 'Used in apps/web/app/(auth)/login/page.tsx'),
  ('auth.magic.back', 'Use a different email', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.magic.sent', 'If that email has an account, a sign-in link is on its way. It works once and expires in an hour.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.magic.sent_title', 'Check your email', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.magic.submit', 'Email me a sign-in link', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.magic.switch', 'Email me a sign-in link instead', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.magic.switch_back', 'Sign in with a password instead', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.new_password', 'New password', 'Used in apps/web/components/account/security-forms.tsx'),
  ('auth.or', 'or', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.password', 'Password', 'Used in apps/web/components/auth/login-form.tsx'),
  ('auth.password_hint', 'At least 8 characters, with letters and numbers.', 'Used in apps/web/components/account/security-forms.tsx'),
  ('auth.reset.expired', 'Your reset link has expired. Ask for a new one.', 'Used in apps/web/app/(auth)/actions.ts'),
  ('auth.reset.request_new', 'Send a new link', 'Used in apps/web/app/(auth)/reset-password/page.tsx'),
  ('auth.reset.submit', 'Save new password', 'Used in apps/web/components/auth/password-forms.tsx'),
  ('auth.reset.subtitle', 'For {email}', 'Used in apps/web/app/(auth)/reset-password/page.tsx'),
  ('auth.reset.title', 'Choose a new password', 'Used in apps/web/app/(auth)/reset-password/page.tsx'),
  ('auth.signup.and', 'and', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.check_email', 'Check your email', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.check_email_text', 'We sent a confirmation link to {email}. Open it to finish creating your account.', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.have_account', 'Already have an account?', 'Used in apps/web/app/(auth)/signup/page.tsx'),
  ('auth.signup.meta', 'Create a free Retexia account with your name and email.', 'Used in apps/web/app/(auth)/signup/page.tsx'),
  ('auth.signup.privacy', 'Privacy policy', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.setup_note', 'Create an account to set up {name}', 'Used in apps/web/components/auth/auth-context.ts'),
  ('auth.signup.sign_in', 'Sign in', 'Used in apps/web/app/(auth)/signup/page.tsx'),
  ('auth.signup.spam_hint', 'No email after a few minutes? Check your spam folder.', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.submit', 'Create account', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.subtitle', 'One account for every {site} product.', 'Used in apps/web/app/(auth)/signup/page.tsx'),
  ('auth.signup.terms', 'Terms', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.terms_prefix', 'By creating an account you agree to our', 'Used in apps/web/components/auth/signup-form.tsx'),
  ('auth.signup.title', 'Create your account', 'Used in apps/web/app/(auth)/signup/page.tsx'),
  ('checkout.agree_and', 'and', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.agree_before', 'I agree to the', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.agree_error', 'Please tick this box to continue.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.agree_refunds', 'Refund & Cancellation Policy', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.agree_terms', 'Terms of Service', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.agreed', 'Agreed', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('checkout.agreement', 'Agreement', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('checkout.agreement_label', 'Terms of Service and Refund & Cancellation Policy', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('checkout.bank_next', 'Next you see our bank details and your order number. Transfer {amount} and upload the slip on your order page. We start as soon as we have checked it.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.button_bank', 'Place order and get bank details', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.button_card', 'Pay {amount}', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.button_team', 'Place order', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.button_trial', 'Start free trial', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.due_today', 'Total due today', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.every_month', 'every month', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.every_year', 'every year', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.existing_text', 'It is still open. You can go to it, or place another order below.', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.existing_title', 'You already have a {name} order', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.existing_view', 'See order {ref}', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.finish_pay', 'Payment', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.finish_team', 'Place your order', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.finish_trial', 'Start your trial', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.from_date', 'from {date}', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.guest_bank', 'Create account and place order', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.guest_card', 'Create account and pay {amount}', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.guest_team', 'Create account and place order', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.guest_trial', 'Create account and start trial', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.have_account', 'Already have an account?', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.line_plan', '{plan}, {cycle}', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.line_setup', 'One-time setup', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.line_trial', '{days}-day free trial', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.line_trial_paid', '{days}-day trial', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.meta_description', 'Check your plan and price, tell us about your business and order {name}.', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.meta_title', 'Order {name}', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.monthly', 'monthly', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.next_amount', 'Next amount', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.next_charge', 'Next charge', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.next_payment', 'Next payment', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.none', 'None', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.not_ready_text', 'Tell us what you need and we will set it up for you.', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.not_ready_title', 'Order {name} by message', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('checkout.plan', 'Plan', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.renewal_bank', 'Your plan renews {every} at {price} until you cancel. You make each bank transfer yourself; nothing is taken from your account. Cancel any time.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.renewal_card', 'Your plan renews automatically {every} at {price} until you cancel. Cancel any time.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.renewal_team', 'Nothing to pay now. We message you with how to pay, then your plan is {price} {period} until you cancel. Cancel any time.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.renewal_trial', 'Your trial is free until {date}. Nothing is charged when it ends and we don''t ask for a card. To keep using it after that, you pay {price} {period}. Cancel any time.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.restored_text', 'We kept them on this device. Check them, then place your order.', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.restored_title', 'Your answers are still here', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.sign_in', 'Sign in', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.start_over', 'Start over', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.summary', 'Order summary', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.trial_ends', 'Trial ends', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('checkout.yearly', 'yearly', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('common.cancel', 'Cancel', 'Used in apps/web/components/account/delete-account.tsx'),
  ('common.close', 'Close', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('common.no', 'No', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('common.yes', 'Yes', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('contact.address', 'Address', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('contact.business', 'Business name', 'Used in apps/web/components/account/profile-form.tsx'),
  ('contact.details', 'Contact details', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('contact.directions', 'Get directions', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('contact.email', 'Email', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.error.message', 'Tell us a little more (at least 5 characters)', 'Used in apps/web/app/(site)/actions.ts'),
  ('contact.hours', 'Hours', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('contact.message', 'How can we help?', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.name', 'Your name', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.phone', 'Phone', 'Used in apps/web/components/account/profile-form.tsx'),
  ('contact.reply_time', 'We reply within one working day.', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.send_another', 'Send another message', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.sent_title', 'Message sent', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.submit', 'Send message', 'Used in apps/web/components/sections/contact-form.tsx'),
  ('contact.success', 'Thank you. We will reply within one working day.', 'Used in apps/web/app/(site)/actions.ts'),
  ('contact.whatsapp', 'WhatsApp', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('contact.whatsapp_button', 'Message us on WhatsApp', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('error.404.contact', 'Contact us', 'Used in apps/web/components/not-found-content.tsx'),
  ('error.404.home', 'Go to the home page', 'Used in apps/web/app/error.tsx'),
  ('error.404.text', 'The link may be old or mistyped. Go to the home page, or tell us what you were looking for.', 'Used in apps/web/components/not-found-content.tsx'),
  ('error.404.title', 'We can''t find that page', 'Used in apps/web/components/not-found-content.tsx'),
  ('error.500.retry', 'Try again', 'Used in apps/web/app/error.tsx'),
  ('error.500.text', 'Please try again. If it keeps happening, message us and we will sort it out.', 'Used in apps/web/app/error.tsx'),
  ('error.500.title', 'Something went wrong', 'Used in apps/web/app/error.tsx'),
  ('faq.contact_link', 'Talk to us', 'Used in apps/web/app/(site)/[slug]/get-started/page.tsx'),
  ('faq.more_questions', 'Still have a question?', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('footer.company', 'Company', 'Used in apps/web/components/site/site-footer.tsx'),
  ('footer.company_number', 'Company No. {number}', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('footer.label', 'Footer', 'Used in apps/web/components/site/site-footer.tsx'),
  ('footer.legal', 'Legal', 'Used in apps/web/components/site/company-line.tsx'),
  ('footer.phone', 'Phone {phone}', 'Used in apps/web/components/site/site-footer.tsx'),
  ('footer.privacy', 'Privacy Policy', 'Used in apps/web/components/site/company-line.tsx'),
  ('footer.products', 'Products', 'Used in apps/web/components/site/site-footer.tsx'),
  ('footer.whatsapp', 'WhatsApp {phone}', 'Used in apps/web/components/site/site-footer.tsx'),
  ('form.back', 'Back', 'Used in packages/forms/src/form-preview.tsx'),
  ('form.choose', 'Choose one', 'Used in packages/forms/src/form-field.tsx'),
  ('form.edit', 'Edit', 'Used in packages/forms/src/form-preview.tsx'),
  ('form.error.choose_at_least', 'Choose at least {n}', 'Used in packages/forms/src/messages.ts'),
  ('form.error.choose_at_most', 'Choose at most {n}', 'Used in packages/forms/src/messages.ts'),
  ('form.error.email', 'Enter a valid email address', 'Used in apps/web/app/(auth)/actions.ts'),
  ('form.error.fix_fields', 'Please check the highlighted fields', 'Used in apps/web/app/(auth)/actions.ts'),
  ('form.error.generic', 'Something went wrong. Please try again, or message us on WhatsApp.', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('form.error.invalid_option', 'Choose one of the options', 'Used in packages/forms/src/messages.ts'),
  ('form.error.number', 'Enter a number', 'Used in packages/forms/src/messages.ts'),
  ('form.error.phone', 'Enter a valid phone number, like +94 77 123 4567', 'Used in apps/web/components/account/profile-form.tsx'),
  ('form.error.rate_limited', 'Too many messages. Please wait a few minutes and try again.', 'Used in apps/web/app/(site)/actions.ts'),
  ('form.error.required', 'Please fill this in', 'Used in apps/web/app/(site)/actions.ts'),
  ('form.error.too_large', 'Enter {n} or less', 'Used in packages/forms/src/messages.ts'),
  ('form.error.too_long', 'Use at most {n} characters', 'Used in packages/forms/src/messages.ts'),
  ('form.error.too_short', 'Use at least {n} characters', 'Used in packages/forms/src/messages.ts'),
  ('form.error.too_small', 'Enter {n} or more', 'Used in packages/forms/src/messages.ts'),
  ('form.error.url', 'Enter a full link, like https://example.com', 'Used in packages/forms/src/messages.ts'),
  ('form.next', 'Next', 'Used in packages/forms/src/form-preview.tsx'),
  ('form.optional', 'optional', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('form.review', 'Review answers', 'Used in packages/forms/src/form-preview.tsx'),
  ('hero.chat_customer', 'Customer', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('hero.chat_label', 'Example conversation', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('maintenance.text', 'We are making a few improvements. Please check back soon.', 'Used in apps/web/app/maintenance/page.tsx'),
  ('maintenance.title', 'We''ll be right back', 'Used in apps/web/app/maintenance/page.tsx'),
  ('nav.account', 'Account', 'Used in apps/web/components/site/user-menu.tsx'),
  ('nav.account_menu', 'Account menu', 'Used in apps/web/components/site/user-menu.tsx'),
  ('nav.all_products', 'All products', 'Used in apps/web/components/site/site-header.tsx'),
  ('nav.close_menu', 'Close menu', 'Used in apps/web/components/site/site-header.tsx'),
  ('nav.home', '{site} home', 'Used in apps/web/app/(auth)/layout.tsx'),
  ('nav.main', 'Main', 'Used in apps/web/components/site/site-header.tsx'),
  ('nav.my_products', 'My products', 'Used in apps/web/components/site/user-menu.tsx'),
  ('nav.open_menu', 'Open menu', 'Used in apps/web/components/site/site-header.tsx'),
  ('nav.profile', 'Profile', 'Used in apps/web/components/site/user-menu.tsx'),
  ('nav.sign_in', 'Sign in', 'Used in apps/web/components/site/user-menu.tsx'),
  ('nav.sign_out', 'Sign out', 'Used in apps/web/components/account/account-nav.tsx'),
  ('nav.skip', 'Skip to content', 'Used in apps/web/app/(site)/layout.tsx'),
  ('onboarding.error.cycle', 'Yearly billing is not available for this package.', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('onboarding.error.package', 'That package is not available. Please choose another.', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('onboarding.error.signed_out', 'Your session has ended. Please sign in again.', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('onboarding.error.unavailable', 'This product cannot be ordered right now.', 'Used in apps/web/app/(site)/[slug]/get-started/actions.ts'),
  ('onboarding.not_answered', 'Not answered', 'Used in packages/forms/src/form-preview.tsx'),
  ('onboarding.progress', 'Form progress', 'Used in packages/forms/src/form-preview.tsx'),
  ('onboarding.review_step', 'Review and submit', 'Used in packages/forms/src/form-preview.tsx'),
  ('onboarding.step_of', 'Step {n} of {total}', 'Used in packages/forms/src/form-preview.tsx'),
  ('onboarding.submit', 'Submit request', 'Used in packages/forms/src/form-preview.tsx'),
  ('order.answers', 'Your answers', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.bank.reference', 'Use {ref} as the payment reference.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.bank.title', 'Transfer {total} to', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.billing', 'Billing', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.cancel.button', 'Cancel request', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.cancel.confirm', 'Request {ref} will be closed. You can always start a new one.', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.cancel.done', 'Your request was cancelled.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.cancel.keep', 'Keep request', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.cancel.not_allowed', 'This request can no longer be cancelled. Message us and we will help.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.cancel.reason', 'Reason', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.cancel.submit', 'Yes, cancel it', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.cancel.title', 'Cancel this request?', 'Used in apps/web/components/account/cancel-order.tsx'),
  ('order.closed_note', 'Message from the team', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.ends.label', 'Cancelled, works until', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.ends.text', 'That is the end of the period you paid for. It won''t renew and you won''t be charged again. Changed your mind? Message us before then.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.ends.title', 'Cancelled. It keeps working until {date}', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.method.changed', 'Payment method changed.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.method.legend', 'How would you like to pay?', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.method.unavailable', 'That payment method isn''t available right now.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.none', 'None', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.open_panel', 'Open {name} panel', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.package', 'Package', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.panel_pending', 'Your panel opens when setup is finished.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.panel_trial_ended', 'Your panel opens again as soon as your payment is confirmed. Your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.panel_trial_ended_team', 'Your panel opens again once you continue with us. Your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.paused_note', 'Why it is paused', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.paused_since', 'Paused since', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.add_phone', 'Add phone number', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.already_paid', 'This request is already paid.', 'Used in apps/web/app/(site)/account/payhere-actions.ts'),
  ('order.pay.amount', '{plan}: {total} to start{setup}, then {price} {cycle}.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.amount_trial_fee', '{plan}: {total} for the trial. If you continue, it comes off your first month ({first}), then {price} {cycle}.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.by_team', 'We''ll message you with how to pay for this request.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel', 'Cancel subscription', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel_confirm', 'Cancel subscription', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel_failed', 'We couldn''t cancel it right now. Please try again, or message us.', 'Used in apps/web/app/(site)/account/payhere-actions.ts'),
  ('order.pay.cancel_keep', 'Keep it', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel_period', 'It keeps working until the end of the period you paid for. It won''t renew and you won''t be charged again. Refunds follow our refund and cancellation policy.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel_title', 'Cancel your subscription?', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancel_until', 'It keeps working until {date}, the end of the period you paid for. It won''t renew and you won''t be charged again. Refunds follow our refund and cancellation policy.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.cancelled_done', 'Your plan is cancelled. You won''t be charged again.', 'Used in apps/web/app/(site)/account/payhere-actions.ts'),
  ('order.pay.card_unavailable', 'Card payment isn''t available right now. Please choose bank transfer, or message us.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.checking_text', 'The amount is different from this order, so we check it first and then message you.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.checking_title', 'We are checking your card payment', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.confirming', 'Thank you! We''re confirming it with PayHere. This page updates by itself in a few seconds.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.failed', 'The payment window couldn''t open. Check your connection and try again.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.monthly', 'a month', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.needs_phone', 'PayHere needs your phone number. Add it in My account → Profile, then press Pay now again.', 'Used in apps/web/app/(site)/account/payhere-actions.ts'),
  ('order.pay.opening', 'Opening secure payment…', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.pay', 'Pay now', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.pay.pay_amount', 'Pay {amount}', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.received', 'Payment received', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.secure', 'Secure payment by PayHere', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.test_text', 'This was a PayHere test: no money was taken, so the order stays unpaid and its panel stays closed.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.test_title', 'Test payment received', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.title', 'Pay to start', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.title_trial', 'Your free trial has ended: pay to continue', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.title_trial_fee', 'Pay to start your trial', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.title_trial_paid', 'Your trial has ended: pay to continue', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.unavailable', 'Online payment isn''t available right now. Please try again shortly or message us.', 'Used in apps/web/app/(site)/account/payhere-actions.ts'),
  ('order.pay.with_setup', ' (setup fee and first period)', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.with_trial_credit', ' (your trial fee is taken off the first period)', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.pay.yearly', 'a year', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.confirmed', 'Paid', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.not_confirmed', 'Not confirmed', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.other', 'Payment', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('order.payment.pending', 'Being checked', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.receipt', 'Receipt {number}', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.refund', 'Refund', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('order.payment.refunded', 'Refunded', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.payment.setup', 'Setup and first period', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('order.payment.subscription', 'Subscription', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('order.payments', 'Payments', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.price', 'Price', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.change', 'Choose another file', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.checking', 'Thank you. We are checking your payment from {date} and will confirm it soon. Your panel opens as soon as it''s confirmed.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.choose', 'Choose a photo or PDF of your payment slip.', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.done', 'Thank you. We will check your payment and confirm it soon.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.proof.file', 'Payment slip or screenshot', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.hint', 'JPG, PNG, WebP, HEIC or PDF, up to 5 MB.', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.none', 'No file chosen', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.not_waiting', 'This request is not waiting for a payment any more.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.proof.note', 'Note for us', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.pick', 'Choose file', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.received', 'Payment slip received', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.reference', 'Payment reference', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.rejected', 'We couldn''t confirm your last slip', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.rejected_text', 'Please check the amount and reference, and send the correct slip.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.size', 'The file must be 5 MB or smaller.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.proof.submit', 'Send payment proof', 'Used in apps/web/components/account/payment-proof-form.tsx'),
  ('order.proof.title', 'Paid? Send us the slip', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.proof.too_many', 'Too many uploads. Please try again later.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.proof.type', 'Upload a photo (JPG, PNG, WebP, HEIC) or a PDF.', 'Used in apps/web/app/(site)/account/actions.ts'),
  ('order.ref', 'Ref', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.renews', 'Next payment due', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.setup', 'Your setup', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.setup_fee', 'Setup fee', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.started', 'Live since', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.submitted', 'Submitted', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.summary', 'Summary', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.timeline', 'Timeline', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial_credit', 'Trial fee taken off', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial_ended_team.body', 'Thank you for trying it. We''ll message you about continuing ({price} {cycle}); nothing to pay on this page. Your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial_ended_team.title', 'Your free trial has ended', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial_fee', 'Trial fee', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial.body', 'Nothing to pay now. Use everything until {date}. After that it is {price} {cycle}, paid from this page; your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial.body_paid', 'Use everything until {date}. To continue, pay {first} for the first month (your {fee} trial fee is taken off), then {price} {cycle}, from this page; your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial.body_team', 'Nothing to pay now. Use everything until {date}. After that it is {price} {cycle}; we''ll message you about continuing. Your setup is kept.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial.price', 'Free for {days} more days, then {price} {per}', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.trial.price_paid', 'Trial: {days} more days, then {price} {per}', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.trial.title', 'Free trial: {days} days left', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.trial.title_paid', 'Trial: {days} days left', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.view_details', 'View details', 'Used in apps/web/components/account/order-card.tsx'),
  ('order.whatsapp', 'Message us on WhatsApp', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('order.whatsapp_message', 'Hi, I have a question about my request {ref}.', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('payhere.badge_alt', 'PayHere: Visa, Mastercard, American Express and other cards and wallets accepted', 'Used in apps/web/components/site/payhere-badge.tsx'),
  ('payhere.secure', 'Secure payments by PayHere', 'Used in apps/web/components/site/payhere-badge.tsx'),
  ('pricing.billing', 'Billing', 'Used in apps/web/components/checkout/checkout.tsx'),
  ('pricing.choose', 'Choose {name}', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('pricing.free', 'Free', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('pricing.monthly', 'Monthly', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('pricing.monthly_only', 'Monthly billing only', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.no_setup_fee', 'No setup fee', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.not_included', 'Not included:', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.per_month', '/ month', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('pricing.per_year', '/ year', 'Used in apps/web/app/(site)/account/products/[ref]/page.tsx'),
  ('pricing.plans', 'Plans', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.setup_fee', '+ {amount} one-time setup', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.trial_note', 'Free for {days} days first. Nothing is charged automatically.', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('pricing.unavailable', 'Not available right now', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.yearly', 'Yearly', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('pricing.yearly_badge', '2 months free', 'Used in apps/web/components/sections/pricing-table.tsx'),
  ('pricing.yearly_saving', 'You save {amount} a year', 'Used in apps/web/components/sections/form-sections.tsx'),
  ('product.free', 'Free', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('product.from_price', 'From {price}/month', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('product.open_free', 'Open {name}', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('product.see', 'See {name}', 'Used in apps/web/app/(site)/account/page.tsx'),
  ('receipt.amount', 'Amount', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.back', 'Back to {ref}', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.billed_to', 'Billed to', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.date', 'Date paid', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.item', 'Description', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.method', 'Payment method', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.method.card', 'Card (PayHere)', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.number', 'Receipt number', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.paid', 'Paid', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.print', 'Print or save as PDF', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.reference', 'Reference', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.refunded', 'Refunded', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.request', 'Request', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.title', 'Receipt', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('receipt.total', 'Total paid', 'Used in apps/web/app/(print)/account/receipts/[id]/page.tsx'),
  ('services.cta_link', 'Tell us about it', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('services.cta_text', 'Have something in mind?', 'Used in apps/web/components/sections/content-sections.tsx'),
  ('theme.dark', 'Dark theme', 'Used in apps/web/app/(auth)/layout.tsx'),
  ('theme.light', 'Light theme', 'Used in apps/web/app/(auth)/layout.tsx'),
  ('theme.switch', 'Switch theme', 'Used in apps/web/app/(auth)/layout.tsx'),
  ('waitlist.already', 'You''re already on the list. We will email you when it opens.', 'Used in apps/web/app/(site)/actions.ts'),
  ('waitlist.email_label', 'Email address', 'Used in apps/web/components/sections/waitlist-form.tsx'),
  ('waitlist.placeholder', 'you@business.lk', 'Used in apps/web/components/sections/waitlist-form.tsx'),
  ('waitlist.privacy', 'One email when it launches. No spam.', 'Used in apps/web/components/sections/waitlist-form.tsx'),
  ('waitlist.submit', 'Join the waitlist', 'Used in apps/web/components/sections/waitlist-form.tsx'),
  ('waitlist.success', 'You''re on the list. We will email you when it opens.', 'Used in apps/web/app/(site)/actions.ts')
on conflict (key) do update set
  value = excluded.value,
  description = excluded.description;
-- @strings:end

-- Lingo: setup fields the team fills in, and the n8n setup action (off until a webhook is saved).
-- 0003_admin.sql adds the same rows when Lingo already exists; edits made in the admin are kept.
insert into public.product_service_fields
  (product_id, key, label, type, help_text, visible_to_customer, required_for_status, sort_order)
select p.id, v.key, v.label, v.type, v.help, v.visible, v.required_for, v.sort_order
from public.products p
join (values
  ('bot_name', 'Bot name', 'text', 'The name customers see in replies.', false, null, 1),
  ('whatsapp_phone_number_id', 'WhatsApp phone number ID', 'text', 'From Meta → WhatsApp → API setup.', false, 'active', 2),
  ('waba_id', 'WhatsApp Business Account ID', 'text', null, false, null, 3),
  ('meta_access_token', 'Meta access token', 'secret', 'Permanent system user token. Stored privately.', false, null, 4),
  ('n8n_workflow_id', 'n8n workflow ID', 'text', null, false, null, 5),
  ('go_live_date', 'Go-live date', 'date', 'Shown to the customer.', true, null, 6)
) as v (key, label, type, help, visible, required_for, sort_order) on true
where p.slug = 'lingo'
on conflict (product_id, key) do nothing;

insert into public.product_actions
  (product_id, key, label, description, allowed_statuses, min_roles, confirm_text, payload_fields, is_enabled, sort_order)
select p.id, 'start_setup', 'Start setup in n8n',
       'Sends the request, answers and setup fields to the Lingo setup workflow.',
       array['setting_up'], array['support', 'admin', 'owner'],
       'This sends the request details to the Lingo setup workflow in n8n.', '{}', false, 1
from public.products p
where p.slug = 'lingo'
on conflict (product_id, key) do nothing;

-- Lingo: link to the bot account for the customer panel (see 0004_lingo_panel.sql).
insert into public.product_service_fields
  (product_id, key, label, type, help_text, visible_to_customer, required_for_status, sort_order)
select p.id, 'lingo_account_id', 'Lingo account ID', 'number',
       'lingo_users.id of this business in the Lingo database. Links the customer''s panel (lingo.retexia.com) to their bot.',
       true, null, 0
from public.products p
where p.slug = 'lingo'
on conflict (product_id, key) do nothing;

-- =============================================================================
-- Retexia Post launch content (same as migrations/0008_post_lingo_launch.sql, parts 1-4)
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. Products: panel addresses, Post goes live
-- ---------------------------------------------------------------------
update public.products set panel_url = 'https://lingo.retexia.com', panel_live = true where slug = 'lingo';
update public.products
   set panel_url = 'https://post.retexia.com',
       panel_live = true,
       status = 'live',
       tagline = 'Your social media runs itself',
       description = 'Every day Post prepares posts in your brand for Facebook and Instagram. Edit or skip anything you like; the rest is published on time.',
       icon = 'calendar-clock'
 where slug = 'post';

-- Features (retexia.com/post "What you get")
delete from public.product_features
 where product_id = (select id from public.products where slug = 'post')
   and id not in (select md5('retexia:feature:post:' || n)::uuid from generate_series(1, 6) n);
insert into public.product_features (id, product_id, icon, title, description, sort_order)
select md5('retexia:feature:post:' || f.n)::uuid, p.id, f.icon, f.title, f.description, f.n
from public.products p
join (values
  (1, 'sparkles', 'Posts made for you, every day', 'Post writes the caption and hashtags and designs the image in your colours, with your logo and your real prices.'),
  (2, 'shield-check', 'You stay in control', 'See each post before it goes out. Approve, edit or deny it; deny and Post makes a new one, up to 10 times.'),
  (3, 'calendar-days', 'Week plan and offers', 'Tell Post about new stock, a weekend sale or a holiday, and it plans your posts around it.'),
  (4, 'share-2', 'Facebook and Instagram', 'Connect your Page and Instagram Business account once. Post publishes to both at the times you choose.'),
  (5, 'languages', 'In your language and tone', 'Captions in English, Sinhala or Tamil, in your brand''s tone, with the words you like and none you don''t.'),
  (6, 'badge-check', 'Checked before it posts', 'Prices, offers and phone numbers come from your own details, so Post never invents a discount.')
) as f (n, icon, title, description) on true
where p.slug = 'post'
on conflict (id) do update set
  icon = excluded.icon,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 2. Post plans (from the product spec; LKR at about Rs. 300 = US$1)
-- ---------------------------------------------------------------------
insert into public.packages (
  product_id, slug, name, tagline, price_monthly, price_yearly, setup_fee, badge, is_featured,
  cta_label, fine_print, is_active, sort_order
)
select p.id, v.slug, v.name, v.tagline, v.monthly, v.yearly, 0, v.badge, v.featured, v.cta,
       'Prices in LKR. Yearly plans include 2 months free. AI allowances reset every month; when one runs out, Post keeps posting with your own photos.',
       true, v.sort_order
from public.products p
join (values
  ('starter', 'Post Starter', 'Your page, posting every day', 5900.00, 59000.00, null, false, 'Choose Starter', 1),
  ('growth', 'Post Growth', 'More posts, more control', 14900.00, 149000.00, 'Most popular', true, 'Choose Growth', 2),
  ('pro', 'Post Pro', 'For several brands or branches', 29900.00, 299000.00, null, false, 'Choose Pro', 3)
) as v (slug, name, tagline, monthly, yearly, badge, featured, cta, sort_order) on true
where p.slug = 'post'
on conflict (product_id, slug) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  price_monthly = excluded.price_monthly,
  price_yearly = excluded.price_yearly,
  setup_fee = excluded.setup_fee,
  badge = excluded.badge,
  is_featured = excluded.is_featured,
  cta_label = excluded.cta_label,
  fine_print = excluded.fine_print,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order;

delete from public.package_features
 where package_id in (select pk.id from public.packages pk join public.products p on p.id = pk.product_id where p.slug = 'post')
   and id not in (
     select md5('retexia:package-feature:post:' || k || ':' || n)::uuid
       from unnest(array['starter', 'growth', 'pro']) k, generate_series(1, 12) n);
insert into public.package_features (id, package_id, label, included, sort_order)
select md5('retexia:package-feature:post:' || f.pkg || ':' || f.n)::uuid, pk.id, f.label, f.included, f.n
from public.packages pk
join public.products p on p.id = pk.product_id and p.slug = 'post'
join (values
  ('starter', 1, '1 business', true),
  ('starter', 2, '2 accounts: your Facebook Page and Instagram', true),
  ('starter', 3, 'Up to 2 posts and 2 stories a day, made for you', true),
  ('starter', 4, '130 AI designs a month', true),
  ('starter', 5, 'Captions and designs in Sinhala, English or Tamil', true),
  ('starter', 6, 'Edit, redo or delete any post, even after it is published', true),
  ('starter', 7, 'Offers and special days', true),
  ('starter', 8, '60 redos a month', true),
  ('starter', 9, 'Week plan', false),
  ('growth', 1, 'Everything in Starter', true),
  ('growth', 2, '4 connected accounts', true),
  ('growth', 3, 'Up to 3 posts and 3 stories a day', true),
  ('growth', 4, '200 AI designs a month', true),
  ('growth', 5, '200 redos a month', true),
  ('growth', 6, 'Week plan: choose what goes out each day', true),
  ('growth', 7, 'Priority WhatsApp support', true),
  ('pro', 1, 'Everything in Growth', true),
  ('pro', 2, 'Up to 3 businesses or branches', true),
  ('pro', 3, '10 connected accounts', true),
  ('pro', 4, 'Up to 5 posts and 5 stories a day', true),
  ('pro', 5, '330 AI designs a month', true),
  ('pro', 6, '500 redos a month', true),
  ('pro', 7, 'Same-day support', true)
) as f (pkg, n, label, included) on f.pkg = pk.slug
on conflict (id) do update set
  label = excluded.label,
  included = excluded.included,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 3. Post order form (short: the brand profile is filled in the panel)
-- ---------------------------------------------------------------------
insert into public.forms (slug, product_id, title, description, submit_label, success_title, success_message, version)
select 'post-onboarding', p.id,
  'Start Retexia Post',
  'A few questions about your business. After payment you set up your brand and connect Facebook and Instagram in your Post panel.',
  'Submit request',
  'Request received',
  'Thank you. We will send the payment details within one working day. Then your Post panel opens at post.retexia.com.',
  1
from public.products p where p.slug = 'post'
on conflict (slug) do update set
  product_id = excluded.product_id,
  title = excluded.title,
  description = excluded.description,
  submit_label = excluded.submit_label,
  success_title = excluded.success_title,
  success_message = excluded.success_message;

update public.products set onboarding_form_id = (select id from public.forms where slug = 'post-onboarding') where slug = 'post';

insert into public.form_steps (id, form_id, step_number, title, description, sort_order)
select md5('retexia:form:post-onboarding:step:' || s.n)::uuid, f.id, s.n, s.title, s.description, s.n
from public.forms f
join (values
  (1, 'Your business', 'So Post knows who it is posting for.'),
  (2, 'Your pages and contact', 'Where Post will publish, and how we reach you.')
) as s (n, title, description) on true
where f.slug = 'post-onboarding'
on conflict (id) do update set
  form_id = excluded.form_id,
  step_number = excluded.step_number,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order;

insert into public.form_fields (
  id, step_id, form_id, key, label, type, placeholder, help_text, options, required, min, max,
  default_value, show_if, width, prefill_from, sort_order
)
select
  md5('retexia:form:post-onboarding:field:' || v.key)::uuid,
  md5('retexia:form:post-onboarding:step:' || v.step)::uuid,
  f.id, v.key, v.label, v.type, v.placeholder, v.help_text, v.options::jsonb, v.required,
  v.min, v.max, v.default_value, v.show_if::jsonb, v.width, v.prefill_from, v.sort_order
from public.forms f
join (values
  (1, 'business_name', 'Business name', 'text', 'Kandy Cakes', null, '[]', true, 2, 120, null, null, 'full', 'profile.business_name', 1),
  (1, 'industry', 'Industry', 'select', 'Choose one', null,
    '[{"value":"clothing","label":"Clothing and fashion"},{"value":"food","label":"Food and restaurants"},{"value":"electronics","label":"Electronics and mobile"},{"value":"beauty","label":"Beauty and salon"},{"value":"health","label":"Health and clinics"},{"value":"education","label":"Education and tuition"},{"value":"travel","label":"Travel and tourism"},{"value":"real_estate","label":"Real estate"},{"value":"hardware","label":"Hardware and building"},{"value":"other","label":"Other"}]',
    true, null, null, null, null, 'half', null, 2),
  (1, 'city', 'City', 'text', 'Kandy', null, '[]', true, 2, 80, null, null, 'half', null, 3),
  (1, 'languages', 'Caption languages', 'checkbox_group', null, 'Pick all that apply.',
    '[{"value":"en","label":"English"},{"value":"si","label":"Sinhala"},{"value":"ta","label":"Tamil"}]',
    true, 1, null, null, null, 'full', null, 4),
  (1, 'goal', 'What should your posts do most?', 'radio_cards', null, null,
    '[{"value":"sales","label":"Bring messages and sales","description":"Offers, prices and new stock."},{"value":"awareness","label":"Keep my page active","description":"Regular, good-looking posts so people remember you."},{"value":"both","label":"Both","description":"A mix of selling and staying visible."}]',
    true, null, null, null, null, 'full', null, 5),
  (2, 'facebook_page', 'Facebook Page link', 'url', 'https://facebook.com/kandycakes', 'Leave empty if you don''t have one yet; we help you create it.', '[]', false, null, 300, null, null, 'half', null, 1),
  (2, 'instagram_handle', 'Instagram username', 'text', '@kandycakes', 'Must be a Business or Creator account. We help you switch, free.', '[]', false, null, 60, null, null, 'half', null, 2),
  (2, 'contact_name', 'Your name', 'text', 'Amaya Perera', null, '[]', true, 2, 120, null, null, 'half', 'profile.full_name', 3),
  (2, 'contact_phone', 'Your WhatsApp number', 'phone', '+94 77 123 4567', 'We message you here about payment and setup.', '[]', true, null, null, null, null, 'half', 'profile.whatsapp', 4),
  (2, 'notes', 'Anything else we should know?', 'textarea', 'Busy seasons, offers you run often, things you never want posted.', null, '[]', false, null, 2000, null, null, 'full', null, 5),
  (2, 'agree', 'I agree to the [Terms](/terms) and [Privacy policy](/privacy), and understand that posts I don''t deny are published automatically', 'checkbox', null, null, '[]', true, null, null, null, null, 'full', null, 6)
) as v (step, key, label, type, placeholder, help_text, options, required, min, max, default_value, show_if, width, prefill_from, sort_order) on true
where f.slug = 'post-onboarding'
on conflict (id) do update set
  step_id = excluded.step_id,
  key = excluded.key,
  label = excluded.label,
  type = excluded.type,
  placeholder = excluded.placeholder,
  help_text = excluded.help_text,
  options = excluded.options,
  required = excluded.required,
  min = excluded.min,
  max = excluded.max,
  default_value = excluded.default_value,
  show_if = excluded.show_if,
  width = excluded.width,
  prefill_from = excluded.prefill_from,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 4. Post FAQs and page
-- ---------------------------------------------------------------------
insert into public.faqs (id, product_id, question, answer, sort_order)
select md5('retexia:faq:post:' || v.n)::uuid, (select id from public.products where slug = 'post'), v.question, v.answer, v.n
from (values
  (1, 'Will Post publish something I didn''t approve?', 'Only if you leave **auto-publish** on (the default): posts you don''t edit or deny go out at their time. Turn auto-publish off in your Post settings and nothing goes out until you tap Approve.'),
  (2, 'What do I need to start?', 'A Facebook Page, and if you want Instagram too, an Instagram **Business** or **Creator** account linked to that Page. You connect them yourself with "Continue with Facebook" in your panel. We help you switch accounts for free.'),
  (3, 'Where do the pictures come from?', 'Post designs an image for each post with AI, in your colours and with your logo. You can also upload your own product photos to your library and use them instead.'),
  (4, 'Can Post get prices or offers wrong?', 'Post only uses prices, offers and contact details from your own product list and settings. If a number on a design can''t be found there, Post leaves it out.'),
  (5, 'What happens when my AI images run out?', 'Your page keeps posting. Post uses photos from your library until the allowance resets next month, or you can move to a bigger plan any time.'),
  (6, 'Can I cancel?', 'Yes. Message us and we stop your plan before the next billing date. Your posts stay on Facebook and Instagram.')
) as v (n, question, answer)
where exists (select 1 from public.products where slug = 'post')
on conflict (id) do update set
  product_id = excluded.product_id,
  question = excluded.question,
  answer = excluded.answer,
  sort_order = excluded.sort_order;

update public.pages
   set seo_title = 'Retexia Post · Your social media runs itself',
       seo_description = 'Post prepares posts in your brand for Facebook and Instagram every day and publishes them on time. Plans from LKR 5,900 a month.',
       is_published = true,
       show_in_sitemap = true
 where slug = 'post';

-- Replace the "coming soon" sections with the launch page.
delete from public.page_sections
 where page_id = (select id from public.pages where slug = 'post')
   and id not in (select md5('retexia:section:post:' || n)::uuid from generate_series(1, 6) n);
insert into public.page_sections (id, page_id, type, anchor, background, eyebrow, title, highlight, subtitle, content, sort_order, is_visible)
select md5('retexia:section:post:' || v.n)::uuid, (select id from public.pages where slug = 'post'),
       v.type, v.anchor, v.background, v.eyebrow, v.title, v.highlight, v.subtitle, v.content::jsonb, v.n, true
from (values
  (1, 'hero', null, 'surface', 'Retexia Post',
    'Your social media runs itself', 'runs itself',
    'Every day Post prepares posts in your brand for Facebook and Instagram. Edit or skip anything you like; the rest goes out on time.',
    '{"visual": "none", "show_halo": true, "primary_cta": {"label": "See plans", "href": "#pricing"}, "secondary_cta": {"label": "How it works", "href": "#how"}}'),
  (2, 'features', 'features', 'surface', 'What you get',
    'Posts every day, in your brand', 'in your brand', null,
    '{"source": "product", "columns": 3}'),
  (3, 'steps', 'how', 'sunk', 'How it works',
    'Set it up once, then relax', 'then relax', null,
    $json${"items": [
      {"icon": "clipboard-list", "title": "Choose a plan", "text": "Pick a plan and answer a few questions about your business."},
      {"icon": "palette", "title": "Set up your brand", "text": "Add your logo, colours, products and the tone you like. About ten minutes."},
      {"icon": "share-2", "title": "Connect Facebook and Instagram", "text": "Continue with Facebook and choose your Page and Instagram account."},
      {"icon": "circle-check", "title": "Approve, or just relax", "text": "Each day's posts are ready in your panel. Edit, deny or let them go out on time."}
    ]}$json$),
  (4, 'pricing', 'pricing', 'surface', 'Pricing',
    'Plans that grow with you', 'grow with you',
    'Pay monthly, or pay yearly and get two months free. No setup fee.',
    '{"product_slug": "post", "show_yearly_toggle": true}'),
  (5, 'faq', 'faq', 'sunk', 'Questions',
    'Questions about Post', 'Post', null,
    '{"product_slug": "post"}'),
  (6, 'cta', null, 'surface', null,
    'Let your page post itself', 'post itself',
    'Choose a plan today. Once your brand is set up, Post starts preparing your posts.',
    '{"primary_cta": {"label": "Choose a plan", "href": "#pricing"}, "secondary_cta": {"label": "Talk to us", "href": "/contact"}}')
) as v (n, type, anchor, background, eyebrow, title, highlight, subtitle, content)
where exists (select 1 from public.pages where slug = 'post')
on conflict (id) do update set
  page_id = excluded.page_id,
  type = excluded.type,
  anchor = excluded.anchor,
  background = excluded.background,
  eyebrow = excluded.eyebrow,
  title = excluded.title,
  highlight = excluded.highlight,
  subtitle = excluded.subtitle,
  content = excluded.content,
  sort_order = excluded.sort_order,
  is_visible = excluded.is_visible;

-- =============================================================================
-- Payment right after the form (Post goes live by itself once paid)
-- =============================================================================
update public.products set auto_activate = true where slug = 'post';

update public.forms
   set success_title = 'Last step: payment',
       submit_label = 'Continue to payment',
       success_message = 'Pay below to start, by bank transfer or card. We begin setting up your Lingo as soon as your payment is confirmed.'
 where slug = 'lingo-onboarding';
update public.forms
   set success_title = 'Last step: payment',
       submit_label = 'Continue to payment',
       success_message = 'Pay below to start, by bank transfer or card. Your Post panel opens at post.retexia.com as soon as your payment is confirmed.'
 where slug = 'post-onboarding';

-- Refund policy page (payment providers need one linked from the site; its text is set below).
insert into public.pages (slug, title, seo_title, seo_description, product_id, is_published, show_in_sitemap)
values ('refund-policy', 'Refund policy', null, 'How refunds work for Retexia plans.', null, true, true)
on conflict (slug) do nothing;
insert into public.page_sections (id, page_id, type, anchor, background, eyebrow, title, highlight, subtitle, content, sort_order, is_visible)
select md5('retexia:section:refund-policy:1')::uuid, g.id, 'rich_text', null, 'surface', 'Legal', 'Refund policy', null,
  'Last updated: 9 October 2026',
  $json${"body": "We want you to be happy with Retexia. If you are not, this is how refunds work."}$json$::jsonb,
  1, true
from public.pages g where g.slug = 'refund-policy'
on conflict (id) do nothing;

insert into public.navigation_items (id, location, label, href, kind, open_in_new_tab, sort_order)
values (md5('retexia:nav:footer_legal:3')::uuid, 'footer_legal', 'Refund policy', '/refund-policy', 'link', false, 3)
on conflict (id) do nothing;

-- PayHere wording (same as migrations/0012_payhere.sql)
-- ---------------------------------------------------------------------
-- Website wording: PayHere
-- ---------------------------------------------------------------------
update public.order_statuses
   set description = 'Pay securely with PayHere to start. Your request is saved; pay any time from your account.'
 where key = 'awaiting_payment';

update public.faqs set answer = 'Choose a plan, answer a few questions, then pay securely by Visa, Mastercard or other cards through PayHere. Your plan renews automatically and we start as soon as the payment goes through.'
 where id = md5('retexia:faq:general:3')::uuid;
update public.faqs set answer = 'Yes. Open the request in your account and press **Cancel subscription**. Your service runs until the end of the period you paid for.'
 where id = md5('retexia:faq:lingo:7')::uuid;
update public.faqs set answer = 'Yes. Press **Cancel subscription** on your request in your account. Posting stops at the end of the period you paid for; your posts stay on Facebook and Instagram.'
 where id = md5('retexia:faq:post:6')::uuid;
update public.faqs set answer = 'Yes. Message us and we switch your plan from your next billing date.'
 where id = md5('retexia:faq:lingo:6')::uuid;

-- Policies aligned with PayHere (same as migrations/0017_policies_payhere.sql)
update public.page_sections s
   set subtitle = 'Last updated: 14 October 2026',
       content = jsonb_set(s.content, '{body}', to_jsonb($md$These terms apply when you use retexia.com or any Retexia product, such as Retexia Lingo, Retexia Post or a custom project. By creating an account or placing an order, you agree to them. Retexia is a business based in Colombo, Sri Lanka; "we" and "us" mean Retexia.

## Who can use Retexia

You must be at least 18 years old and allowed to act for the business you order for.

## Your account

You need an account to order a product. Give us accurate details, keep your login details safe and tell us straight away if you think someone else has used your account. You are responsible for what happens in your account.

## Orders

When you order a plan, you answer a few questions about your business and then pay. An order is a request to buy: we may contact you with questions, and we can decline or cancel an order, for example if a price on the site was wrong, the service can't be provided for your business, or we suspect fraud. If we do, we refund what you paid in full.

## Delivery of the service

All Retexia products are online services: nothing is shipped. Setup starts as soon as the first payment goes through, and we tell you in your account and by email when your service is ready. Most services are ready within 1 to 3 working days after we have what we need from you (for example, access to your Facebook Page for Retexia Post, or your WhatsApp number for Retexia Lingo).

## Prices and payment

Prices are shown on the pricing page, in the currency stated there. Payments are processed securely by PayHere (PayHere (Private) Limited, Sri Lanka); we never see or store your full card details. By paying, you allow us to charge the price of your plan through PayHere. Monthly plans renew every month and yearly plans every year until you cancel. A setup fee, where a plan has one, is paid once with the first payment. Fees charged by third parties, such as Meta for WhatsApp messages, are billed at cost. Promotional prices are valid only for the period stated. We will tell you at least 30 days before we change the price of an active plan.

## Cancelling

You can cancel any time from your account: open the request and press Cancel subscription. Your plan keeps running until the end of the period you paid for and is not renewed after that. Refunds are covered by our [refund policy](/refund-policy).

## Retexia Post: your posts and your approval

Retexia Post writes captions and designs pictures with AI, using only the business details, products and prices you give us, and publishes them to the Facebook Page and Instagram account you connect. You can see, change, redo or delete every post, and you can switch automatic publishing off so that nothing goes out without your approval. AI can make mistakes, especially in text on pictures, so please check your posts. You are responsible for the content published on your accounts and for having the right to the products, photos and logos you give us. You give us access to your Page through Facebook's own Page access settings and can remove it at any time; posting then stops.

## Using the products fairly

You agree not to use Retexia products to send spam, to mislead people, or to break the law or WhatsApp's and Meta's rules. We may pause a service that is used this way.

## Your content

You keep ownership of your business information, product lists, photos and messages. You allow us to use them only to provide the service to you. The posts and designs made for you are yours to use for your business.

## Our content and software

The Retexia website, software, templates, names and logos belong to Retexia. You may not copy, resell or reverse engineer them.

## Availability

We work hard to keep every product running, but we cannot promise it will never be interrupted, for example when WhatsApp, Facebook, Instagram or another provider has a problem. We will tell you about planned maintenance in advance.

## Limits of our responsibility

The services are provided as they are and as available. As far as the law allows, our total responsibility to you is limited to the amount you paid us in the three months before the problem happened. We are not responsible for lost profits or indirect losses.

## Changes to these terms

We may update these terms. If a change matters, we will tell you by email or on this page before it takes effect.

## Law

These terms are governed by the laws of Sri Lanka.

## Contact

Questions about these terms? Email admin@retexia.com or see our [contact page](/contact).$md$::text))
  from public.pages g
 where g.id = s.page_id and g.slug = 'terms' and s.type = 'rich_text';

update public.page_sections s
   set subtitle = 'Last updated: 14 October 2026',
       content = jsonb_set(s.content, '{body}', to_jsonb($md$This policy explains what information Retexia collects, why we collect it and how we keep it safe. If anything is unclear, email us at admin@retexia.com.

## Who we are

Retexia is a Sri Lankan business, based in Colombo, that sells ready-made digital tools, such as Retexia Lingo and Retexia Post, and builds custom websites, apps and automations. In this policy, "we" and "us" mean Retexia.

## What we collect

- **Account details:** your name, email address and password (stored only in encrypted form).
- **Profile and business details:** phone and WhatsApp numbers, business name, and the answers you give in our order forms.
- **Payment details:** the plan, amounts and dates of your payments. Your card details are handled by PayHere; we never see or store your full card number.
- **Messages you send us:** through the contact form, the waitlist, email or WhatsApp.
- **Retexia Lingo:** when Lingo runs on your WhatsApp number, the messages your customers send and the replies are processed so the service can work, and kept for reports and chat history as described in your plan.
- **Retexia Post:** your brand details, logo, products and prices, the posts and pictures made for you, and access to the Facebook Page and Instagram account you connect (the access key is stored encrypted).
- **Basic technical data:** such as browser type and pages visited, to keep the site secure and working.

## How we use it

- To create and manage your account.
- To set up, run and support the products you order, for example to write and design your posts and publish them at your times.
- To reply to your questions and send you updates about your orders and posts, by email or WhatsApp if you turned WhatsApp messages on.
- To take payments and handle refunds.
- To send product news, only if you agreed to it. You can stop these at any time.
- To keep our services secure, prevent fraud and meet legal duties.

We do not sell your information.

## Who helps us run the service

We share only what each provider needs to do its job:

- **Supabase** (database) and **Vercel** (website hosting).
- **PayHere**, a licensed Sri Lankan payment gateway, for payments and refunds.
- **Meta** (WhatsApp, Facebook and Instagram), to send WhatsApp messages and to publish your posts.
- **OpenAI**, to write captions and create pictures for Retexia Post from your business details. We send only the details needed for your posts.
- Our automation server, which carries out these jobs.

Some of these providers may store data outside Sri Lanka. We choose providers with strong security. We may also share information when the law requires it.

## Cookies

We use only essential cookies, to keep you signed in and remember settings such as the colour theme. We do not use advertising cookies. You can block cookies in your browser, but signing in will not work without them.

## How long we keep it

We keep account and order information while your account is open and for as long as the law requires afterwards (for example, for tax records). Chat data for a product is deleted within 90 days after the service ends, unless you ask us to delete it sooner. Facebook and Instagram access for Retexia Post is deleted when you disconnect or the service ends; posts already published stay on your Page unless you delete them.

## Your choices and rights

You can see and update your profile in your account. You can ask us for a copy of your data, to correct it, or to delete it, by emailing admin@retexia.com. We will reply within 30 days.

## Security

We use encrypted connections, encrypted storage for access keys, access controls and row-level security in our database so each customer can only see their own information. No system is perfectly secure, but we work to protect your information and will tell you if a breach affects you.

## Changes

If we change this policy in a way that matters, we will tell you by email or on this page before the change takes effect, and update the date at the top.

## Contact

Retexia, Colombo, Sri Lanka. Email: admin@retexia.com. More ways to reach us are on our [contact page](/contact).$md$::text))
  from public.pages g
 where g.id = s.page_id and g.slug = 'privacy' and s.type = 'rich_text';

update public.page_sections s
   set subtitle = 'Last updated: 14 October 2026',
       content = jsonb_set(s.content, '{body}', to_jsonb($md$We want you to be happy with Retexia. If you are not, this is how refunds work. All Retexia products are online services, so there is nothing to return or ship back.

## 14-day money-back guarantee

If you are not satisfied, ask for a refund within **14 days of your first payment** and we will refund it in full, including any setup fee.

## Renewals

You can ask for a refund of a renewal (monthly or yearly) within **14 days of the renewal date**. Cancel first from your account (Cancel subscription) so the plan is not renewed again.

## If we can't provide the service

If we cancel your order, or your service is down for a long time because of a problem on our side, we refund the affected period in full, whenever it happens.

## What can't be refunded

- Payments older than 14 days, apart from the case above. You can still cancel at any time, so you are not charged again.
- Fees paid to third parties on your behalf, such as Meta's WhatsApp message fees, which we bill at cost.
- Custom projects (websites, apps and automations): work already delivered under your quote. The quote sets out the payment and refund terms for each stage.

## How to ask

Email admin@retexia.com with your request reference (for example PST-2026-0001) and the reason. We reply within 2 working days.

## How refunds are paid

Approved refunds go back to the card you paid with, through PayHere. It usually takes 5 to 10 working days for the money to show, depending on your bank.

## Who processes payments

Payments and refunds are processed securely by PayHere (PayHere (Private) Limited, Sri Lanka).

## Cancelling

You can cancel any time from your account. Your plan keeps running until the end of the period you paid for and is not renewed after that.

## Contact

Questions about a payment or a refund? Email admin@retexia.com or see our [contact page](/contact).$md$::text))
  from public.pages g
 where g.id = s.page_id and g.slug = 'refund-policy' and s.type = 'rich_text';

update public.pages
   set seo_description = 'How refunds work for Retexia plans paid through PayHere: 14-day money-back guarantee, renewals, and how refunds are paid.'
 where slug = 'refund-policy';
update public.pages
   set seo_description = 'The terms for using the Retexia website and services: orders, delivery, payment through PayHere, cancelling and your content.'
 where slug = 'terms';
update public.pages
   set seo_description = 'How Retexia collects, uses and protects your information, including payments, Retexia Post and cookies.'
 where slug = 'privacy';

-- Prices in LKR for PayHere (same as migrations/0018_lkr_prices.sql)
update public.site_settings set currency_code = 'LKR', currency_locale = 'en-LK' where id = 1;
update public.packages set currency = null where currency is not null and currency <> 'LKR';

update public.packages pk
   set price_monthly = v.monthly, price_yearly = v.yearly, setup_fee = v.setup, fine_print = v.fine
  from public.products p,
       (values
         ('lingo', 'core', 6900.00, 69000.00, 9900.00, 'Prices in Sri Lankan rupees (LKR). WhatsApp marketing message fees charged by Meta are billed at cost. Yearly plans include 2 months free.'),
         ('lingo', 'pro', 14900.00, 149000.00, 19900.00, 'Prices in Sri Lankan rupees (LKR). WhatsApp marketing message fees charged by Meta are billed at cost. Yearly plans include 2 months free.'),
         ('lingo', 'supreme', 34900.00, 349000.00, 49900.00, 'Prices in Sri Lankan rupees (LKR). WhatsApp marketing message fees charged by Meta are billed at cost. Yearly plans include 2 months free.'),
         ('post', 'starter', 5900.00, 59000.00, 0, 'Prices in Sri Lankan rupees (LKR). Yearly plans include 2 months free. AI allowances reset every month; when one runs out, Post keeps posting with your own photos.'),
         ('post', 'growth', 14900.00, 149000.00, 0, 'Prices in Sri Lankan rupees (LKR). Yearly plans include 2 months free. AI allowances reset every month; when one runs out, Post keeps posting with your own photos.'),
         ('post', 'pro', 29900.00, 299000.00, 0, 'Prices in Sri Lankan rupees (LKR). Yearly plans include 2 months free. AI allowances reset every month; when one runs out, Post keeps posting with your own photos.')
       ) as v (product, slug, monthly, yearly, setup, fine)
 where p.id = pk.product_id and p.slug = v.product and pk.slug = v.slug;

-- Any other plan still saying "US dollars".
update public.packages set fine_print = replace(fine_print, 'Prices in US dollars.', 'Prices in Sri Lankan rupees (LKR).')
 where fine_print like '%US dollars%';

-- Requests not paid yet: priced again from their plan, in LKR.
update public.orders o
   set price_amount = case when o.billing_cycle = 'yearly' then coalesce(pk.price_yearly, pk.price_monthly) else pk.price_monthly end,
       setup_fee = pk.setup_fee,
       currency = 'LKR'
  from public.packages pk
 where pk.id = o.package_id
   and coalesce(o.currency, '') <> 'LKR'
   and o.status in ('submitted', 'reviewing', 'awaiting_payment')
   and not exists (select 1 from public.payments x where x.order_id = o.id and x.status = 'confirmed');

update public.pages set seo_description = replace(seo_description, 'Plans from US$25 a month.', 'Plans from LKR 6,900 a month.') where slug = 'lingo';
update public.pages set seo_description = replace(seo_description, 'Plans from US$19 a month.', 'Plans from LKR 5,900 a month.') where slug = 'post';

update public.site_settings set address = regexp_replace(address, '^\s*battamulla', 'Battaramulla', 'i')
 where id = 1 and address ~* '^\s*battamulla';

-- Payment methods wording (same as migrations/0020_payment_methods.sql, part 6)
-- ---------------------------------------------------------------------
-- 6. Website wording: bank transfer or card
-- ---------------------------------------------------------------------
update public.order_statuses
   set description = 'Pay by bank transfer or card to start. Your request is saved; pay any time from your account.'
 where key = 'awaiting_payment';
update public.order_status_transitions
   set customer_note_template = 'Good news: your request is approved. Open it in your Retexia account to pay by bank transfer or card.'
 where to_status = 'awaiting_payment';
update public.faqs set answer = 'Choose a plan and answer a few questions. Then pay by bank transfer (upload the slip in your account; we confirm it within one working day) or by card where available. We start as soon as the payment is confirmed.'
 where id = md5('retexia:faq:general:3')::uuid;

update public.page_sections s
   set content = jsonb_set(s.content, '{body}', to_jsonb(
     replace(s.content ->> 'body',
       'Payments are processed securely by PayHere (PayHere (Private) Limited, Sri Lanka); we never see or store your full card details. By paying, you allow us to charge the price of your plan through PayHere.',
       'You can pay by bank transfer (upload the slip in your account; your plan starts when we confirm it) or by card. Card payments are processed securely by PayHere (PayHere (Private) Limited, Sri Lanka); we never see or store your full card details. By paying by card, you allow us to charge the price of your plan through PayHere.')))
  from public.pages g
 where g.id = s.page_id and g.slug = 'terms' and s.type = 'rich_text'
   and position('pay by bank transfer' in s.content ->> 'body') = 0;

update public.page_sections s
   set content = jsonb_set(s.content, '{body}', to_jsonb(
     replace(s.content ->> 'body',
       'Approved refunds go back to the card you paid with, through PayHere. It usually takes 5 to 10 working days for the money to show, depending on your bank.',
       'Approved refunds go back the way you paid: to your card through PayHere, or to your bank account for bank transfers. It usually takes 5 to 10 working days for the money to show, depending on your bank.')))
  from public.pages g
 where g.id = s.page_id and g.slug = 'refund-policy' and s.type = 'rich_text';

update public.page_sections s
   set content = jsonb_set(s.content, '{body}', to_jsonb(
     replace(s.content ->> 'body',
       '- **Payment details:** the plan, amounts and dates of your payments. Your card details are handled by PayHere; we never see or store your full card number.',
       '- **Payment details:** the plan, amounts and dates of your payments, and the bank slips you upload for bank transfers. Your card details are handled by PayHere; we never see or store your full card number.')))
  from public.pages g
 where g.id = s.page_id and g.slug = 'privacy' and s.type = 'rich_text';

-- =====================================================================
-- Website content for the new retexia.com (same as migrations/0063_website_content.sql)
-- =====================================================================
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
       contact_phone = '+94770570109',
       whatsapp_number = '+94770570109',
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

-- Data deletion link (same as migrations/0066_data_deletion_link.sql)
insert into public.navigation_items (id, location, label, href, kind, open_in_new_tab, sort_order)
values (md5('retexia:nav:footer_legal:data-deletion')::uuid, 'footer_legal', 'Data deletion', '/data-deletion', 'link', false, 2)
on conflict (id) do update set label = excluded.label, href = excluded.href, sort_order = excluded.sort_order;
update public.navigation_items set sort_order = 3 where location = 'footer_legal' and href = '/terms';
update public.navigation_items set sort_order = 4 where location = 'footer_legal' and href = '/refund-policy';
