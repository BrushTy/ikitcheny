-- Main owner: the owner with the earliest owner_since timestamp is protected
-- (can't be removed or demoted). Existing owners keep their original spot by
-- backfilling from the membership's created_at.
alter table household_members add column owner_since timestamptz;
update household_members set owner_since = created_at where role = 'owner';
