-- =====================================================================
-- 0058 — Scale learns from the seller's past ads (feeder.retexia.com/scale/winners)
--
-- Scale now reads up to 90 days of each ad account (30 days more each hour until it has
-- them) and remembers each ad's format (video / photo / carousel), so it can learn which
-- products, formats and first days turn into winners. Safe to run again.
-- =====================================================================

alter table feeder.scale_objects add column if not exists format text check (format in ('video', 'image', 'carousel', 'other'));
comment on column feeder.scale_objects.format is 'Scale: an ad''s format from its creative (video / image / carousel / other); null for campaigns and ad sets.';

alter table feeder.scale_accounts add column if not exists history_from date;
comment on column feeder.scale_accounts.history_from is 'Scale: the oldest day read from Facebook for this ad account (it reads back to 90 days, 30 days at a time).';
