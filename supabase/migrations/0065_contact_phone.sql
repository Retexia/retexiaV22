-- =====================================================================
-- 0065 — Retexia's working number is now 077 057 0109
--
-- The website's contact and WhatsApp number (every page, footer, policies,
-- checkout). Safe to run again. Applied live on 2026-12-17.
-- =====================================================================

update public.site_settings
   set contact_phone = '+94770570109',
       whatsapp_number = '+94770570109'
 where id = 1;
