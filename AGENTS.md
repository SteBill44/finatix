# Front-end architecture
- Build public exam discovery from `PAPERS` through `examPresentation`; the same four groups must drive homepage and navigation so all sixteen exams retain canonical destinations.
- Use `Layout` route classes for marketing versus study surfaces; shared tokens and controls connect both without ornamental effects in learning or admin interfaces.
- Keep sales readiness and enrolment decisions in existing hooks/handlers; redesign presentation only, never infer access from marketing catalogue membership.
- Button `trace` is an inert prop kept for existing callers; the travelling hover border was removed at the owner's request and must not return.
- Keep initial content visible and use native scrolling; route transitions must respect reduced motion and never hide content captured for prerendering.
- Keep homepage section composition independent of theme and business logic; structural references may reorder reusable sections without replacing visual tokens, catalogue data or guarded actions.
- Navbar and Footer link groups come from `src/lib/siteStructure.ts`; add public destinations there so the two never drift apart.
- Public marketing pages follow one skeleton: `public-hero` (plain title, intro) → content sections → `FinalCTA` closing band.
- `src/index.css` is the single source of tokens and shared classes; never add global selectors that restyle pages by position or class-name pattern, because they silently override page-level design.
- Beginner guidance lives on `/cima-journey` and exam discovery on `/courses`; retired entry URLs redirect there (keeping query filters) instead of rendering duplicate pages.
- Study pages (`study-surface`) use the `page-header` pattern with a plain h1; marketing type classes (`public-title`, `section-title`) stay on public pages.
- Orange has three roles: `--primary` fills, `--primary-hover` hover fills, `--primary-text` small text (wired through Tailwind `textColor`); never use `hover:bg-primary/NN` or white text on bright orange, because both fall below 4.5:1 contrast.
- After sign-in, destinations come from `src/lib/returnTo.ts` only; never navigate to an unvalidated path from state, storage or the URL, to prevent open redirects.

# Build, SEO and server functions
- Indexable public routes live in `scripts/seo-routes.mjs` (static head tags plus browser prerender) and must match `public/sitemap.xml`; a test enforces it so crawlers never get stale metadata.
- Never-indexed path prefixes live in `src/lib/privatePaths.ts`, mirroring `public/robots.txt`; `SEOHead` and the `Protected` wrapper apply them, so pages need no per-page flag.
- Server functions take CORS headers from `_shared/cors.ts` (allowlist in `_shared/origins.ts`); never echo the request Origin or send `*`, because checkout is callable while signed out.
- Lesson PDFs live in the private `resources` bucket under `lesson-pdfs/<course>/` and are opened through signed URLs (`parseStorageUrl`); never serve course notes from `public/`, because they are course-access content.
- Progress figures (quiz averages, last active, streak days, practice totals) come only from `src/lib/quizStats.ts`, `studyActivity.ts` and `practiceStats.ts`; never recompute them in a component, because pages then disagree.
- Student-facing dates go through `src/lib/formatDate.ts` (en-GB) and people's names through `profileDisplayName` in `src/lib/profile.ts`; never call `toLocaleDateString()` without a locale, because it renders US dates for some browsers.
- Quiz pass marks live in `supabase/functions/_shared/passMark.ts` (import-free, re-exported by `src/lib/passMark.ts`), and `passRuleFor(quizType, courseSlug)` is the only selector; never hard-code a pass percentage or compare a rounded one, because the app, the submission function and the database rule `quiz_attempt_passed` must agree.
- Adaptive-practice rules (smoothed mastery, area weighting, allocation, spaced-review tiers) run in the database; `src/lib/practicePlan.ts` is their tested reference model, so change both together and write answers only through `record_practice_answer` / `record_quiz_submission_details`, never with direct table writes from a function.
- Whether an answer can be submitted (`isAnswerReady`) and the type hints live in `src/lib/questionAnswers.ts`, used by `QuestionRenderer` on every question screen; never test `answer === null` in a page, because empty lists and blank numbers are not answers.
- A practice question's lesson is `COALESCE(quiz_questions.lesson_id, quizzes.lesson_id)` within the same course, resolved in the database; never guess a lesson from the syllabus area, and open chapter notes only through `signedResourceUrl` (private `resources` bucket), because a wrong link or a public URL misleads or leaks course content.
- Bars fixed to the bottom of the screen (bottom navigation, a page's purchase or action bar, cookie banner) report their height through `useBottomBar` and are placed with the `above-*` / `*-spacer` classes in `src/index.css`; never position one with a fixed `bottom-N` or pad a page by a guessed height, because bars then cover each other or the footer.
- Text wraps (`break-words`) rather than using `truncate`, `line-clamp-*` or a fixed width over 320px, and buttons, select triggers and dialogs size by minimum height; `src/test/responsiveCutOff.test.ts` and `scripts/responsive-check.py` enforce it.
