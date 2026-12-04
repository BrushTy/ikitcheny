-- 0009: Cook history — one row each time someone taps "I cooked this".
-- Only ADDS a table; safe to run on the live database.

create table if not exists cook_log (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  recipe_name  text not null check (char_length(recipe_name) between 1 and 80),
  -- The recipe as cooked ({ steps: [...], ingredients: [...] }), so it can be
  -- opened and cooked again from the history.
  recipe       jsonb not null default '{}'::jsonb,
  cooked_by    text check (cooked_by is null or char_length(cooked_by) <= 40),
  cooked_at    timestamptz not null default now()
);
create index if not exists cook_log_household_cooked_at on cook_log (household_id, cooked_at desc);

-- Like every other table: RLS on, no policies, so only the server can use it.
alter table cook_log enable row level security;
