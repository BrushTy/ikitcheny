# iKitcheny — Design Handoff

## Brand idea

iKitcheny should feel like a warm, capable kitchen companion—not a stock database with a cute sticker on top. The mascot is a guide and a little moment of delight, while the actual interface remains calm, legible and practical for adults and families.

**Brand line:** A little kitchen magic, every day.  
**Tagline:** Your Personal Kitchen Companion in Your Pocket.  
**Established:** EST. 2026.

## Visual source

The orange-and-white chef cat app-icon crop in `assets/miso-app-icon.jpg` comes from the brand-board image supplied in the conversation. The three food photographs are original showcase imagery generated for the demo. The icon system is drawn inline in `app.js` with a consistent rounded stroke treatment.

## Colour tokens

| Token | Hex | Usage |
|---|---|---|
| Kitchen cream | `#FFF7EA` | Main page background |
| Caramel orange | `#F5A24B` | Primary actions and positive emphasis |
| Deep terracotta | `#C96F3D` | Active states and accents |
| Cocoa brown | `#6B4A3B` | Main text and brand anchors |
| Sage green | `#8BAE84` | Freshness, routines and positive statuses |
| Peach | `#F7C9B6` | Soft secondary surfaces |
| Butter yellow | `#FAD97B` | Gentle highlights and reminders |
| Warm white | `#FFFDF8` | Cards and dialogs |

Use cream and warm white for most surfaces. Orange is an accent, not a blanket colour. Use sage to communicate freshness and progress; use warning/error colours only when the status really warrants them.

## Typography

- **Baloo 2:** expressive headings, short labels and wordmark styling.
- **Nunito:** readable UI copy, buttons and labels.
- **Fraunces:** sparing editorial accent for a handwritten/cookbook feeling.

Do not use the decorative typeface for long instructions or ingredient details.

## Icon language

The app uses a small custom inline SVG set in `app.js`: 24 × 24 viewBox, rounded caps and joins, 1.7px stroke. Functional icons remain simple and consistent; the mascot and food photography provide personality. Avoid mixing emoji, unrelated 3D icons and thin line icon families.

Key mappings:

- Home — `HOME`
- Fridge — `FRIDGE`
- Freezer — `SNOW`
- Pantry — `PANTRY`
- Recipes — `COOK`
- Shopping — `BASKET`
- Favourites — `HEART`
- Routine — `CHECKLIST`
- Profile — `USER`
- Shared household — `USERS`
- Settings — `SETTINGS`
- Add — `PLUS`
- Scan/photo — `CAMERA` / `SCAN`
- Search — `SEARCH`
- Expiry/time — `CLOCK` / `CALENDAR`
- Freshness — `SPROUT` / `LEAF`
- Ingredient categories — `CARROT`, `APPLE`, `MILK`, `BEEF`, `WHEAT`, `CHEESE`, `FISH`, `EGG`

## Main screens

### Home

A personal greeting; featured recipe photo; four small storage/expiry counts; one gentle expiry reminder panel; three quick actions; and recipe cards picked from the kitchen's ingredient set. The hero should make cooking feel inviting without making inventory secondary.

### My Kitchen

The primary operational screen. Filter by All, Fridge, Freezer, Pantry and Use Soon. Each ingredient card carries name, category, quantity/unit, storage and expiry status with simple quantity controls and edit action.

### Discover Recipes

Food photography carries most of the visual weight. Show meal categories, cooking time, difficulty and an ingredient-match count. A recipe detail view separates ingredients from numbered method steps. Missing ingredients can be added to the shopping list.

### Shopping List

Fast add, tick-off, delete and a simple reminder panel. Keep the list easy to use one-handed on mobile.

### Favourites

A personal recipe shelf, saved with a heart.

### Kitchen Routine

A low-pressure checklist with completion progress. Avoid streak pressure, guilt messaging or gamification that makes chores feel competitive.

### Profile and household

A simple profile/preferences panel and a household-member example make the family-sharing concept tangible. The demo member names and roles are illustrative only; production must read the real household roster and permissions.

## Interaction conventions

- Primary CTA: caramel orange with white text.
- Secondary CTA: cocoa brown or warm neutral.
- Cards: warm-white surface, fine warm border, subtle shadow and 14–20px radius.
- Status: include text labels, not colour alone.
- Feedback: short toast message for saved/added/ticked-off actions.
- Destructive actions: ask for confirmation in production.
- Empty states: short helpful language and the mascot, never a blank screen.
- Motion: small transitions only; honour `prefers-reduced-motion`.

## Production integration contract

This showcase deliberately does not fake a cloud backend. The live developer should connect the same UI to the existing system:

1. `inventory` load/save → real household-scoped inventory service.
2. `scan` file flow → secure upload + image recognition endpoint → editable detection results → user confirmation → inventory create.
3. `recipes` matching → actual recipe AI endpoint with real inventory, expiry priority, dietary settings and missing-ingredient rules.
4. `shopping` and `favourites` → server-persisted household/user records.
5. `routine` → household-scoped task records and recurrence rules, if supported.
6. Notifications → real server-side expiry calculations; never rely only on a browser tab being open.

Do not put API keys in `app.js`. Do not silently save uncertain image detections. Do not mix data between household accounts.
