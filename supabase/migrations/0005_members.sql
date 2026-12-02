-- iKitcheny: house membership tied to accounts. Owners can reset the link
-- and manage members; members can edit and delete items.
-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null check (role in ('owner','member')),
  created_at   timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index household_members_user_idx on household_members (user_id);

-- Only one owner per house.
create unique index one_owner_per_household on household_members (household_id) where role = 'owner';

-- RLS with no policies: only the server's service-role client reads/writes it,
-- like the other tables.
alter table household_members enable row level security;
