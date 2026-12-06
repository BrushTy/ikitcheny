-- Kitchen history: items that leave the kitchen (used up, thrown away) keep
-- their finished_at/finished_by so the history page can show what happened,
-- and anything that hits 0 moves to history automatically instead of sitting
-- on the kitchen list as "Out of stock".
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

-- Who finished the item (account name, or the name a guest typed); null when
-- nobody was signed in.
alter table items add column if not exists finished_by
  text check (finished_by is null or char_length(finished_by) <= 40);

-- The history page reads one household's finished items, newest first.
create index if not exists items_household_finished
  on items (household_id, finished_at desc)
  where status <> 'active';

-- One-time move of items already sitting at 0 (they used to stay "active" as
-- "Out of stock"): they become "used up" history entries now.
update items
   set status = 'used',
       finished_at = now()
 where status = 'active'
   and quantity = 0;
