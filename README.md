# iKitcheny

A shared kitchen tracker for housemates: what's in the fridge, what's about to expire, what to cook with it, what to buy, and what it all cost — in English or Bahasa Melayu.

**Try it live:** <https://ikitcheny.vercel.app>

Built for the ILMUcode: Jom Bina Hackathon (1–8 Dec 2026).

## What it does

### The kitchen

- Create a household and get a private link/QR to share with housemates — anyone who opens it can look around and add items, then join (or claim an unowned house) with one tap
- Accounts: sign in with email + password or Google, email confirmation links, forgot-password reset, and a Settings page (display name, password change, theme, text size, language, kitchen preferences)
- Members and owners with a protected main owner; masked emails (e.g. `nab•••shf@gmail.com`) show next to names so same-named housemates are distinguishable
- Add items with quantity, unit, location (fridge, freezer, pantry), expiry date, price per unit and who added them
- Stock levels: In stock / Low stock / Out of stock badges with a per-item low-stock threshold, plus a Low stock filter
- Expiry states with detail ("Expired · 3 days ago"), a "Use these first" expiry bell in the top bar, and once-a-day Miso reminders when food needs using

### Cooking with Miso

- **Discover recipes**: recipe ideas from the ILMU API built around what expires soonest, chips for meal type, a strict "use what I have" pantry mode, and recipe **search** — type any dish and Miso shows how to cook it with what's in the kitchen
- **Kitchen preferences** (Settings): halal by default, vegetarian, no beef/seafood/nuts, allergies and spice level — every recipe prompt follows them
- **Cook flow**: "I cooked this" deducts the used ingredients from the kitchen (smart unit matching: g↔kg, ml↔l, plurals), tells you exactly what was missing, and can add the missing items to the shopping list
- **Cook history**: every cooked dish is logged with who cooked it and when, with "Cook again"
- **Favourites**: save recipes with one tap, cook them later
- **Weekly routine**: plan favourite meals per day and meal slot

### Shopping & spending

- **Smart basket**: Miso suggests restocking low/out-of-stock items ("Add to basket / Not now / Don't buy again"), a quantity stepper and price per unit per line, running totals, clear basket
- Ticking a basket item records a purchase and restocks the linked kitchen items; unticking undoes both
- **Spending page**: this month vs last month, a 6-month chart, most spent on, and shopping history grouped by day (Malaysia time) — tap to record what you actually paid

### Around the app

- **Grocery photo scan**: photograph your haul and the AI lists the items to confirm; the photo never touches the database
- **First-time tour**: Miso the cat walks new accounts through the app (per account, skippable, replayable with `?tour=1`)
- **English & Bahasa Melayu** everywhere — pages, buttons, toasts, errors, dates, and even Miso's AI replies — chosen in Settings, the header pill, the sidebar or the phone More sheet; saved per account with no flash on load
- Light/dark/system theme and small/normal/large text size, both applied before first paint
- Phone-first: bottom nav with a More sheet, compact scan/add popups, layouts that work from 375px up

## Run it locally

1. Create a free project at [supabase.com](https://supabase.com).
2. In Supabase, open **SQL Editor** and run **ALL migrations in `supabase/migrations` in order** (`0001_init.sql` through `0009_cook_history.sql`). They are run by hand, not automatically.
3. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API** in Supabase. The variables (by name, see `.env.example` for what each is for):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — browser-side auth
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` — the server-side service-role client
   - `ADMIN_EMAILS` — comma-separated allowlist for the admin pages
   - `ILMU_API_KEY` — optional, for recipe ideas / search / photo scan
   - `ILMU_VISION_MODEL`, `ILMU_API_BASE_URL` — optional overrides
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

## How the code is organised

```
src/
├── app/                    Routes only. Pages stay thin: fetch data, then render a feature component.
├── components/
│   ├── layout/             App shell: header, footer + footer columns, house sidebar/topbar/bottom nav, menus
│   └── ui/                 Small reusable pieces: icons, Skeleton, Toast, Logo, Theme/Language toggles
├── hooks/                  React hooks shared across features (useEscapeClose)
├── features/               One folder per feature, each owning components/, actions.ts (writes), queries.ts (reads)
│   ├── account/            Settings page pieces, auth forms, kitchen prefs (prefs.ts types / server.ts / client.ts)
│   ├── admin/              Admin actions split by area (users/houses/items) + a barrel actions.ts
│   ├── ai/                 Recipe ideas, recipe search, cook history, photo scan (scan-actions.ts)
│   ├── favourites/         Saved recipes and the cook-from-favourites flow
│   ├── household/          Create/join/claim/leave/delete houses; member count
│   ├── inventory/          Kitchen board, item dialogs, stock levels
│   ├── members/            Roles and the protected main owner
│   ├── notifications/      The "Kitchen news" bell (expiry alerts + recently added stock)
│   ├── onboarding/         Miso's first-time tour
│   ├── routine/            Weekly meal plan
│   ├── shopping/           Basket, restock suggestions, purchases
│   └── spending/           Spending tracker and purchase totals
├── database/               Supabase clients only: client.ts (service role), auth-server.ts/auth-client.ts, household-lookup.ts (getHousehold/requireHousehold — shared by nearly every feature)
├── i18n/                   English + Bahasa Melayu: messages/*.ts (every string as [en, ms]), server/client translators
├── lib/                    Pure helpers, no React and no database: dates, stock (unit matching), months, maskEmail, formText, locations, authErrors, appearance
└── services/               ilmu.ts — the single client for the ILMU API
```

## How data flows

**Reads:** a page (server component) calls a feature's `queries.ts`, which talks to `db()` (the service-role Supabase client). Anything a page re-reads several times per request is wrapped in React `cache()`. Actions and pages never read each other's data directly — they go through the feature's queries.

**Writes:** a form (or a client component) calls a server action in the feature's `actions.ts`. The action validates input, re-checks the household from its FormData (`requireHousehold`), writes via `db()`, then calls `refresh()` so the server-rendered page updates. Client components can't use `db()` at all.

**Auth:** the browser only ever holds the anon key. The service-role key is used exclusively inside server actions and queries.

## Adding a translated string

1. Add the key to the right topic file in `src/i18n/messages/*.ts` as a pair: `"stock.low": ["Low stock", "Stok rendah"]`.
2. Server code: `const t = await getT();` then `t("stock.low")`. Client code: `const t = useT();`. Vars: `t("expiry.daysAgo", { n: 3 })`.
3. TypeScript fails the build if a key is missing from either language, and unknown keys can't be typed at all.

## Stack

- Next.js (App Router, Server Actions, cacheComponents) with Tailwind CSS
- Supabase (PostgreSQL), accessed only from the server
- Deployed on Vercel

## Privacy note

Anyone with a household's link can see and edit its list, so share it only with your housemates.

- The app stores only what you type: item names, quantities, prices, an optional first name, and the household name.
- Grocery photos are analysed in your browser, sent to the AI service for identification, and never stored.
- Household creators are responsible for what their members add — please don't store personal details about other people in item names or notes.
- If a link leaks, use "Reset invite link" on the kitchen page to instantly disable it.

## Cooking suggestions

Recipe ideas, recipe search and grocery scanning call the ILMU API (Anthropic-compatible, `https://api.ilmu.ai/anthropic`). Add `ILMU_API_KEY=...` to `.env.local` — get one at <https://console.ilmu.ai/dashboard>. Without a key the rest of the app still works; the buttons explain that it's missing.

## Scanning groceries

"Scan groceries" sends a downscaled photo (~1024px JPEG) from the browser to the ILMU vision model (default `ilmu-glm-5.3-flash`, which accepts image input natively). The photo never touches the database; only the confirmed, edited item list is saved. Model and endpoint are configurable via `ILMU_VISION_MODEL` / `ILMU_API_BASE_URL` in `.env.local`.

## AI tools used

- **ILMUcode (main build tool):** built the backend from then on — server actions, Supabase queries and migrations, and the ILMU AI integration — plus the cook suggestions, shopping list, photo scanning with ILMU vision, and the full buy -> scan -> cook -> track flow.
- **Claude (Anthropic), for part of the build:** planning the idea and scope, choosing the tech stack, and the initial project setup (Next.js project, Supabase schema and basic inventory, commit 83f5091). Our ILMUcode invitation code had landed in our email's junk folder and we didn't notice it at first, so we thought we hadn't received access yet. To avoid losing time, we used Claude for this early setup, then switched to ILMUcode as our main build tool once we found the invitation.
