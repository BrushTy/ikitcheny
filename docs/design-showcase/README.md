# iKitcheny — Interactive Website Showcase

A responsive, clickable frontend prototype for **iKitcheny — Your Personal Kitchen Companion in Your Pocket**. The visual direction is based on the supplied iKitcheny brand board: warm cream, caramel orange, sage green, cocoa brown, peach, butter yellow, the orange-and-white chef cat, and a friendly illustrated-cookbook feeling.

## What is included

- Responsive desktop sidebar and mobile bottom navigation.
- Home dashboard with household overview, expiry reminders, quick actions and recipe suggestions.
- My Kitchen: Fridge, Freezer, Pantry and Use Soon filters; ingredient search; add, edit, remove and quantity controls.
- Discover Recipes: meal filters, recipe cards with food photography, ingredient-match indicators, favourites and recipe detail views.
- Shopping List: add, tick off and remove items; add missing ingredients from a recipe.
- Favourite Recipes: saved recipe collection.
- Kitchen Routine: editable checklist with progress tracking.
- Profile/preferences and shared-household example dialogs.
- Ingredient edit, remove and quantity controls.
- Grocery photo picker with a photo preview and clear hand-off point for the real AI recognition API.
- Local browser persistence using `localStorage`.
- Installable PWA metadata and a small service worker for static assets when hosted on HTTPS or localhost.
- Custom, consistent inline SVG icon set (no icon library dependency at runtime).

## Open it locally

1. Download and extract the ZIP.
2. Open a terminal in the extracted `ikitcheny-showcase` folder.
3. Run a local static server:

   ```bash
   python -m http.server 8000
   ```

4. Open `http://localhost:8000` in a browser.

For phone testing, deploy the folder to a Vercel static project or use a local-network server with your computer and phone on the same Wi-Fi.

## Deploy to Vercel

1. Upload the complete folder to a GitHub repository.
2. Import the repository in Vercel.
3. Select **Other** as the framework preset.
4. Leave the build command blank.
5. Set the output directory to `.` (the project root).
6. Deploy.

The entry point is `index.html`. Keep `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js` and the complete `assets/` folder beside it.

## Demo data and production boundaries

This is a **design and interaction showcase**, not a connected production service.

- The initial ingredients, shopping entries, routine tasks and recipe catalogue are sample data.
- Changes persist in the current browser only using `localStorage`; they do not sync between phones or household members.
- Grocery photo selection and preview are implemented. Actual AI ingredient recognition is not connected.
- Recipe matching is a local demo that compares the sample recipe ingredients with the local inventory. It does not call a recipe-generation model.
- Authentication, household permissions, cloud database, real notifications, and backend APIs are not implemented in this showcase.
- No API keys or credentials are included. Keep production keys on a server, never in browser JavaScript.

## Recommended integration order for the developer

1. Preserve the current iKitcheny authentication and household model.
2. Replace the `localStorage` data functions in `app.js` with the existing inventory API/database calls.
3. Connect the scan flow to a secure server endpoint that calls the existing image-recognition service; keep a user confirmation/edit step before saving detections.
4. Connect recipe discovery and recipe details to the real recipe endpoint, passing the user's actual inventory and expiry priorities.
5. Sync shopping lists, favourites and routines to the household account with the right permissions.
6. Add server-side expiry reminders and test mobile layouts, accessibility and household data isolation.

## Project files

- `index.html` — screens, dialogs and app structure.
- `styles.css` — all brand tokens, responsive styles and component styles.
- `app.js` — icons, sample data, navigation, interactions and local persistence.
- `assets/` — supplied mascot crop, brand-board reference crop, recipe photography and app icons.
- `manifest.webmanifest` — installable web-app metadata.
- `sw.js` — simple static-asset caching.
- `DESIGN-HANDOFF.md` — design tokens, components and integration notes.

**Brand line:** A little kitchen magic, every day.  
**Tagline:** Your Personal Kitchen Companion in Your Pocket.  
**Established:** EST. 2026.
