-- 0055 — Autopublish: videos up to 500 MB (TikTok's video limit; Meta allows more).
--
-- The panel now uploads with resumable (TUS) 6 MB chunks and shows a percentage
-- (apps/panels/lib/storage/resumable-upload.ts), so big files no longer fail on one
-- network hiccup.
--
-- IMPORTANT: a bucket can't go past the project's *Global file size limit*
-- (Dashboard → Storage → Settings). On the Supabase Free plan that is 50 MB at most,
-- so files over 50 MB are refused until the project is on Pro and the global limit
-- is raised to at least 500 MB.

update storage.buckets
   set file_size_limit = 524288000 -- 500 MB
 where id = 'autopublish';
