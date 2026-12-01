-- iKitcheny: household-shared favourite meals.
-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table favourite_meals (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 120),
  -- Ordered cooking steps.
  steps        text[] not null default '{}',
  -- [{"name": "Eggs", "quantity": 3, "unit": "", "itemId": null}, ...]
  -- itemId is the inventory id when the ingredient came from the kitchen,
  -- null for staples; kept so "I cooked this" can deduct like recipes do.
  ingredients  jsonb not null default '[]',
  added_by     text check (char_length(added_by) <= 40),
  created_at   timestamptz not null default now()
);

create index favourite_meals_household on favourite_meals (household_id, created_at);

-- One favourite name per household: a unique index that ignores case makes
-- the duplicate check airtight even if two housemates save at once.
create unique index favourite_meals_household_name_ci
  on favourite_meals (household_id, lower(name));

-- Row Level Security on, with no policies: the public anon key can read or
-- write nothing. Only the app's server, using the secret service role key,
-- can reach this table.
alter table favourite_meals enable row level security;
