-- =====================================================================
-- 0066 — "Data deletion" in the footer, next to Privacy Policy
--
-- The page itself is fixed code (apps/web/app/(site)/data-deletion). Meta and
-- TikTok ask for it as the app's "Data deletion instructions URL".
-- Order in the Legal column: Privacy, Data deletion, Terms, Refund.
-- Safe to run again.
-- =====================================================================

insert into public.navigation_items (id, location, label, href, kind, open_in_new_tab, sort_order)
values (md5('retexia:nav:footer_legal:data-deletion')::uuid, 'footer_legal', 'Data deletion', '/data-deletion', 'link', false, 2)
on conflict (id) do update set label = excluded.label, href = excluded.href, sort_order = excluded.sort_order;

update public.navigation_items set sort_order = 3 where location = 'footer_legal' and href = '/terms';
update public.navigation_items set sort_order = 4 where location = 'footer_legal' and href = '/refund-policy';
