-- iKitcheny: weekly meal routine built from favourite meals.
-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create table meal_routine (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references households (id) on delete cascade,
  -- 0 = Sunday ... 6 = Saturday (JS Date convention).
  day_of_week       smallint not null check (day_of_week between 0 and 6),
  meal              text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  favourite_meal_id uuid not null references favourite_meals (id) on delete cascade,
  added_by          text check (char_length(added_by) <= 40),
  created_at        timestamptz not null default now(),
  -- One plan per slot: re-picking a meal replaces the row instead of duplicating.
  unique (household_id, day_of_week, meal)
);

create index meal_routine_household on meal_routine (household_id, day_of_week);

-- Row Level Security on, with no policies: the public anon key can read or
-- write nothing. Only the app's server, using the secret service role key,
-- can reach this table.
alter table meal_routine enable row level security;
