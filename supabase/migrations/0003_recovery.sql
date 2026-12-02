-- iKitcheny: recovery code for households. Shown once when the invite link
-- is reset, so the owner can get back in without the link (e.g. lost device).
-- Run this in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

alter table households add column if not exists recovery_code text;

-- Row Level Security already enabled on households with no policies:
-- only the server (service role key) can read or write recovery codes.
