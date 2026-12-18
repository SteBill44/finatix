# Quick Wins Roadmap

## ArcX structure, Finatix styling (November 2026)
- [x] Adapt homepage ordering from the current ArcX reference without copying its design or claims.
- [x] Preserve April styling, unified exam links and existing functionality; verify both themes and mobile (1440/390; 201 tests passed).

## ArcX structure across the whole site (December 2026)
- [x] Shared site map drives navbar (Exams, Resources, Pricing, About, Contact) and footer columns.
- [x] Course list: level sections with anchors and introductions; closing CTA.
- [x] About page in story / at a glance / principles order; closing CTA on Pricing and Why CIMA.
- [x] Start pages retired (redirects); Contact and course detail restyled in the December evaluation pass.

## Whole-site evaluation and redesign (December 2026) — see docs/site-evaluation-2026-12-18.md
- [x] Audit public, account and learning screens; record findings.
- [x] One stylesheet: tokens, type scale and surfaces without leftover overrides or decorative effects.
- [x] Homepage rebuilt around direct exam discovery; duplicate sections removed.
- [x] Entry pages consolidated: /start, /start/paper → /courses; /start/new → /cima-journey (beginner guide).
- [x] Catalogue cards, course page panel for enrolled students, dashboard hierarchy and "Resume lesson".
- [x] Consistent headers on student tool pages; calmer quiz and mock result screens.
- [x] Copy pass on public pages (plain headings, sentence case).
- [x] Independent review corrections: dashboard async default, truthful save-status feedback, help labels; 207 tests pass.
- [ ] Merge /papers/:code landing pages into course pages — waits on the owner's decision.
- [ ] Confirm pricing feature lists and Corporate plan items are real services — waits on the owner.
- [ ] Checkout, payment return, sign-up and quiz submission not exercised (no real payments or live data writes).

1. **Polish empty states**
   - Create shared `EmptyState` component
   - Apply to Dashboard, Certificates, Notifications, Flashcards, Referrals, Achievements, MasteryRadar, DashboardRedesigned

2. **Improve course discovery**
   - Add Case Study toggle, Free/Paid filter, Sort dropdown to Courses page
   - Add debounce to search input
   - Keep all filtering client-side (small catalog)

3. **Speed up purchase flow**
   - Add sticky mobile buy bar on CourseDetail
   - Add clearer value props above price
   - Keep existing desktop pricing card
4. **Theme embedded checkout** to match site (orange/charcoal)
5. **VAT inclusive pricing** - shown price is the final price, VAT inside

## Editorial redesign (Oct 2026)
- [x] Ethnocare-inspired editorial homepage rebuild (hero motif, levels journey, benefits, approach, case studies, FAQ, CTA)
- [x] Reusable animated perimeter-trace border for marketing buttons (CSS, asChild-safe, reduced-motion, focus, touch)
- [x] Extend type/button language to About, Start, Pricing, catalogue header
- [x] Verify 1920/1440/1024/390, light/dark, reduced motion, button states; tests/build
