-- 0008: Smart kitchen — stock levels, smart shopping basket and spending.
-- Only ADDS columns/tables/functions (nothing existing is removed). Safe to
-- run on the live database; the current app keeps working before and after.

-- 1. Items: allow "out of stock" (quantity 0), a low-stock threshold and an
--    estimated price per unit (RM).
alter table items drop constraint if exists items_quantity_check;
alter table items add constraint items_quantity_check check (quantity >= 0);
alter table items add column if not exists low_stock_at numeric
  check (low_stock_at is null or low_stock_at >= 0);
alter table items add column if not exists price numeric(10, 2)
  check (price is null or price >= 0);

-- 2. Shopping list becomes a basket: quantity, unit, estimated price per
--    unit, and (optionally) the kitchen item it refills.
alter table shopping_list add column if not exists quantity numeric not null default 1
  check (quantity > 0);
alter table shopping_list add column if not exists unit text
  check (unit is null or char_length(unit) <= 20);
alter table shopping_list add column if not exists price numeric(10, 2)
  check (price is null or price >= 0);
alter table shopping_list add column if not exists item_id uuid
  references items (id) on delete set null;
-- The same kitchen item can only be in the basket once while not yet bought
-- (stops duplicate "buy again" entries).
create unique index if not exists shopping_list_one_open_per_item
  on shopping_list (household_id, item_id)
  where item_id is not null and bought = false;

-- 3. Purchases: one row per basket item marked as purchased (spending history).
create table if not exists purchases (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references households (id) on delete cascade,
  list_entry_id uuid references shopping_list (id) on delete set null,
  item_id       uuid references items (id) on delete set null,
  name          text not null check (char_length(name) between 1 and 80),
  quantity      numeric not null default 1 check (quantity > 0),
  unit          text check (unit is null or char_length(unit) <= 20),
  total         numeric(10, 2) check (total is null or total >= 0),
  added_by      text check (added_by is null or char_length(added_by) <= 40),
  bought_at     timestamptz not null default now()
);
create index if not exists purchases_household_bought_at on purchases (household_id, bought_at desc);
-- One purchase per basket entry (ticking twice can't double-count spending).
create unique index if not exists purchases_one_per_list_entry
  on purchases (list_entry_id) where list_entry_id is not null;
alter table purchases enable row level security;

-- 4. Restock choices for low-stock suggestions: "Not now" (snoozed until a
--    date) or "Don't buy again" (never), per item name in a household.
create table if not exists restock_prefs (
  household_id uuid not null references households (id) on delete cascade,
  name_key     text not null check (char_length(name_key) between 1 and 80),
  state        text not null check (state in ('snoozed', 'never')),
  snooze_until timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (household_id, name_key)
);
alter table restock_prefs enable row level security;

-- 5. Atomic, never-negative stock change. Used by the app instead of
--    read-then-write, so two people tapping at once can't corrupt a count.
--    Returns the new quantity, or null if the item isn't active in that house.
create or replace function adjust_item_quantity(p_item uuid, p_household uuid, p_delta numeric)
returns numeric
language sql
as $$
  update items
     set quantity = greatest(0, quantity + p_delta)
   where id = p_item
     and household_id = p_household
     and status = 'active'
  returning quantity;
$$;

-- Like every other table, the new ones have RLS on with no policies: only the
-- server (service role) can read or write them; browsers never can.
revoke all on function adjust_item_quantity(uuid, uuid, numeric) from public, anon, authenticated;
