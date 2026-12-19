-- 0069: The home "Services" section is hidden (0068), so its links go too: footer (Company) and
-- header. Hidden, not deleted; turn is_visible back on when the section returns.
update public.navigation_items set is_visible = false where href = '/#services';
