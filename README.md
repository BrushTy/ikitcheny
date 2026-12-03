# iKitcheny

A shared kitchen tracker for housemates: what's in the fridge, what's about to expire, and who bought it.

**Try it live:** <https://ikitcheny.vercel.app>

Built for the ILMUcode: Jom Bina Hackathon (1–8 Dec 2026).

## What works so far

- Create a household and get a private link to share with housemates
- Accounts: sign in with email + password or Google, email confirmation links, forgot-password reset, and an account page where you can change your display name
- House membership: owners and members, claim an unowned house, join with a link, leave, and a protected main owner
- Members can be told apart even with the same name — masked emails (e.g. `nab•••shf@gmail.com`) show next to names
- Add items with quantity, location (fridge, freezer, pantry), expiry date and who added them
- Items sorted by expiry, with "Use these first" for anything expiring within two days
- Mark items as eaten or thrown away, with running counts of each
- "What can I cook?" — recipe ideas (any meal: breakfast, lunch, dinner, snack) from the ILMU API that use up what expires soonest first
- A shared shopping list with bought/unbought ticks
- Scan groceries: photograph your haul and the AI picks out the items for you to confirm

## Run it locally

1. Create a free project at [supabase.com](https://supabase.com).
2. In Supabase, open **SQL Editor** and run **ALL migrations in `supabase/migrations` in order** (`0001_init.sql` through `0007_main_owner.sql`).
3. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API** in Supabase.
4. Install and start:

   ```bash
   npm install
   npm run dev
   ```

5. Open <http://localhost:3000>.

### Supabase setup

- Enable **custom SMTP** (Authentication → SMTP) so confirmation and reset emails are actually delivered.
- The **Confirm signup** template must link to `/auth/confirm?type=email&next=/`, and the **Reset password** template to `/auth/confirm?type=recovery&next=/reset-password`.
- Email links expire after 5 minutes.
- **Site URL**: `https://ikitcheny.vercel.app`
- **Redirect URLs**: `https://ikitcheny.vercel.app/**` and `http://localhost:3000/**`

## Project structure

```
src/
├── app/            Routes and pages only (page.tsx, layout.tsx, loading.tsx, error.tsx, route.ts) — URLs unchanged
├── components/     Shared UI bits (Skeleton, NavPill, ThemeToggle)
├── database/       Everything Supabase: client.ts (service-role client), auth-server.ts/auth-client.ts, queries.ts (query helpers)
├── features/       One folder per feature area, each with actions.ts ("use server") and components/
│   ├── household/  Create, join, claim, leave, delete houses; invite/recovery codes
│   ├── members/    Roles and the protected main owner
│   ├── inventory/  Add/edit/finish/delete kitchen items
│   ├── shopping/   Shopping list entries and "Got it"
│   ├── favourites/ Saved recipes
│   ├── routine/    Weekly meal plan
│   ├── ai/         Recipe suggestions and grocery photo scanning (ILMU API)
│   └── account/    Sign-in/sign-up/forgot-password forms, display name, account chip
├── services/       ilmu.ts — the single client for the ILMU API
└── lib/            Small generic helpers (dates, maskEmail, authErrors, locations)
```

## Stack

- Next.js (App Router, Server Actions) with Tailwind CSS
- Supabase (PostgreSQL), accessed only from the server
- Deployed on Vercel

## Privacy note

Anyone with a household's link can see and edit its list, so share it only with your housemates.

- The app stores only what you type: item names, quantities, an optional first name, and the household name. No emails, phone numbers or accounts.
- Grocery photos are analysed in your browser, sent to the AI service for identification, and never stored.
- Household creators are responsible for what their members add — please don't store personal details about other people in item names or notes.
- If a link leaks, use "Reset invite link" on the kitchen page to instantly disable it.

## Cooking suggestions

The "What can I cook?" button calls the ILMU API (Anthropic-compatible, `https://api.ilmu.ai/anthropic`). Add `ILMU_API_KEY=...` to `.env.local` — get one at <https://console.ilmu.ai/dashboard>. Without a key the rest of the app still works; the buttons explain that it's missing.

## Scanning groceries

"Scan groceries" sends a downscaled photo (~1024px JPEG) from the browser to the ILMU vision model (default `ilmu-glm-5.3-flash`, which accepts image input natively). The photo never touches the database; only the confirmed, edited item list is saved. Model and endpoint are configurable via `ILMU_VISION_MODEL` / `ILMU_API_BASE_URL` in `.env.local`.

## AI tools used

- **ILMUcode (main build tool):** built the cook suggestions, shopping list, photo scanning with ILMU vision, and the full buy -> scan -> cook -> track flow.
- **Claude (Anthropic), for part of the build:** planning the idea and scope, choosing the tech stack, and the initial project setup (Next.js project, Supabase schema and basic inventory, commit 83f5091). We used it because we started planning before receiving ILMUcode access, then switched to ILMUcode as our main build tool.
