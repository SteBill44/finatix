# Finatix

Independent online study platform for the CIMA qualification: sixteen exams across the Certificate, Operational, Management and Strategic levels, including the three case studies. Live at <https://finatix.io>. Finatix is not accredited by or affiliated with CIMA or AICPA & CIMA.

## Stack

- React 18, TypeScript, Vite, Tailwind CSS v3 and shadcn/ui
- React Router (single-page app) and TanStack Query
- Lovable Cloud for the database, sign-in, file storage and server functions (`supabase/functions`)
- Stripe test payments through Lovable Payments
- Vitest for unit tests; Deno tests for shared server-function code

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development server on port 8080 |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run check` | Type check, tests and lint, in that order |
| `npm run build` | Production build, then the prerender step |
| `deno test --allow-env supabase/functions/_shared/` | Server-function tests |

## Build and prerendering

`npm run build` runs `vite build` and then `scripts/prerender.mjs`, which works in two passes over the public routes in `scripts/seo-routes.mjs`:

1. **Static head tags** (always): each route gets `dist/<route>/index.html` with its own title, description, canonical URL and social tags. No browser needed.
2. **Full render** (only if a headless Chromium is available): those files are replaced with fully rendered HTML. If no browser can start, the build still succeeds and prints a prominent `FULL PRERENDER SKIPPED` warning. Set `PRERENDER_CHROMIUM_PATH` to a Chromium binary if Playwright cannot find one.

Adding a public page means adding it to `scripts/seo-routes.mjs` and `public/sitemap.xml`; a test fails if the two differ.

## Where things live

- `src/pages` — one component per route; routes are declared in `src/App.tsx`
- `src/components`, `src/hooks`, `src/lib` — shared UI, data hooks and helpers
- `src/lib/papers.ts` — the sixteen exams; `src/lib/siteStructure.ts` — navigation and footer links
- `src/lib/privatePaths.ts` — pages that must never be indexed (mirrors `public/robots.txt`)
- `supabase/functions` — server functions; `_shared/origins.ts` lists the browser origins allowed to call them
- `docs/` — audits, evaluations and internal checklists
- `AGENTS.md` — architecture rules to follow when changing the code

## Notes

- Hosting returns the app for every URL with HTTP 200, so the not-found page is marked `noindex` in the page itself.
- Response headers cannot be set from this repository; see the latest audit notes in `docs/` for what that limits.
