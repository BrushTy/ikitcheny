<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

- **Every user-facing string is translated.** Add it to the right topic file in `src/i18n/messages/*.ts` as a `key: [en, ms]` pair. Server code uses `await getT()`, client code uses `useT()`. Admin pages are the exception — they stay English.
- **The browser never touches the database.** Only server actions and queries use `db()` (the service-role client, `src/database/client.ts`). Client components call server actions instead.
- **No `Date.now()` in a render body.** It breaks the React purity lint rule — pass "today" in as a prop from the server (`todayISO()`), or call it inside an event handler/effect.
- **Pages stay thin.** `src/app` fetches data and renders a feature component; the UI, actions and queries live in `src/features/<feature>/`.
