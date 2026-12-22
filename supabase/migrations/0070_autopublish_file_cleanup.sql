-- =====================================================================
-- 0070 — Autopublish uploads in Supabase Storage follow the same rule as
-- the ones in Cloudflare R2: once a file is more than 7 days old and no
-- unfinished launch needs it, it is deleted (the panel deletes it through
-- the Storage API; this only lists them). A daily wake-up makes sure the
-- clean-up runs even on days with no launch.
-- =====================================================================

create or replace function feeder.autopublish_stale_files(p_limit int default 100)
returns table (path text)
language sql stable security definer set search_path = '' as $$
  select o.name
    from storage.objects o
   where o.bucket_id = 'autopublish'
     and o.created_at < now() - interval '7 days'
     -- no launch still waiting for it (a media node that isn't done, or a creative with no media node yet)
     and not exists (
       select 1 from feeder.ad_creatives c
        where c.storage_path = o.name
          and (
            exists (select 1 from feeder.ad_nodes n
                     where n.launch_ref = c.launch_ref and n.level = 'media'
                       and c.position = any (n.creative_positions) and n.state <> 'done')
            or not exists (select 1 from feeder.ad_nodes n
                            where n.launch_ref = c.launch_ref and n.level = 'media'
                              and c.position = any (n.creative_positions))
          )
     )
   order by o.created_at
   limit greatest(1, least(p_limit, 500));
$$;
revoke execute on function feeder.autopublish_stale_files(int) from public, anon, authenticated;
grant execute on function feeder.autopublish_stale_files(int) to service_role;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('retexia-autopublish-file-cleanup', '17 3 * * *', $c$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'feeder_ads_tick_url'),
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'X-Retexia-Key', (select decrypted_secret from vault.decrypted_secrets where name = 'post_cron_key')),
        body := '{}'::jsonb, timeout_milliseconds := 55000)
       where exists (select 1 from vault.decrypted_secrets where name = 'feeder_ads_tick_url')
         and exists (select 1 from feeder.autopublish_stale_files(1));
    $c$);
  end if;
end $$;
