# iKitcheny

A shared kitchen tracker for housemates: what's in the fridge, what's about to expire, and who bought it.

Built for the ILMUcode: Jom Bina Hackathon (1–8 Dec 2026).

## What works so far

- Create a household and get a private link to share with housemates
- Add items with quantity, location (fridge, freezer, pantry), expiry date and who added them
- Items sorted by expiry, with "Use these first" for anything expiring within two days
- Mark items as eaten or thrown away, with running counts of each

## Run it locally

1. Create a free project at [supabase.com](https://supabase.com).
2. In Supabase, open **SQL Editor**, paste the contents of `supabase/migrations/0001_init.sql`, and run it.
3. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API** in Supabase.
4. Install and start:

   ```bash
   npm install
   npm run dev
   ```

5. Open <http://localhost:3000>.

## Stack

- Next.js (App Router, Server Actions) with Tailwind CSS
- Supabase (PostgreSQL), accessed only from the server
- Deployed on Vercel

## Privacy note

Anyone with a household's link can see and edit its list, so share it only with your housemates.
