-- 0010: Feedback — one row each time someone sends feedback from the app menu.
-- Only ADDS a table; safe to run on the live database.

create table if not exists feedback (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('idea', 'problem', 'other')),
  message    text not null check (char_length(message) between 3 and 1000),
  -- Who sent it (null for guests). Name and email are copied at send time so
  -- the admin list still makes sense if the account is later deleted.
  user_id    uuid references auth.users (id) on delete set null,
  name       text check (name is null or char_length(name) <= 40),
  email      text check (email is null or char_length(email) <= 200),
  -- Where they were when they sent it, e.g. /h/abc123/kitchen, and their language.
  page       text check (page is null or char_length(page) <= 200),
  lang       text check (lang is null or lang in ('en', 'ms')),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_at on feedback (created_at desc);

-- Like every other table: RLS on, no policies, so only the server can use it.
alter table feedback enable row level security;
