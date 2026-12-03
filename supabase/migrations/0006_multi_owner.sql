-- iKitcheny: allow multiple owners per house. Any owner can promote members
-- to owner or demote other owners, and an owner can leave once another owner
-- remains (the app enforces "at least one owner"). Run this in Supabase:
-- Dashboard -> SQL Editor -> New query -> paste -> Run.

drop index if exists one_owner_per_household;
