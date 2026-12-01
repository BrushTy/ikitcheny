-- iKitcheny: shared kitchen inventory for one household of housemates.
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  -- Secret code in the household's link. Anyone with the link can use it,
  -- so share it only with your housemates.
  invite_code text not null unique,
  created_at  timestamptz not null default now()
);

create table items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  quantity     numeric not null default 1 check (quantity > 0),
  unit         text check (char_length(unit) <= 20),
  location     text not null default 'fridge' check (location in ('fridge', 'freezer', 'pantry')),
  expires_on   date,
  added_by     text check (char_length(added_by) <= 40),
  -- 'active' = still in the kitchen; 'used' = eaten; 'wasted' = thrown away.
  -- Keeping used and wasted rows lets the app show how much food was saved.
  status       text not null default 'active' check (status in ('active', 'used', 'wasted')),
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);

create index items_household_status_expiry on items (household_id, status, expires_on);

create table shopping_list (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  added_by     text check (char_length(added_by) <= 40),
  bought       boolean not null default false,
  created_at   timestamptz not null default now()
);

create index shopping_list_household on shopping_list (household_id, bought);

-- Row Level Security on, with no policies: the public anon key can read or write nothing.
-- Only the app's server, using the secret service role key, can reach these tables.
alter table households    enable row level security;
alter table items         enable row level security;
alter table shopping_list enable row level security;
