# Finatix site evaluation and redesign pass — 18 December 2026

Scope: every public page, the sign-in and checkout entry screens, and the signed-in student pages, reviewed in source and in the running site (1440, 1024, 390 and 1920 px; light and dark). Nothing was published. No payment, quiz submission or enquiry was sent.

"Observed" means seen in the rendered site or the code. "Not tested" items are listed at the end.

## 1. Highest-impact problems found

| # | Where | What was wrong (observed) | Effect on the student | What changed |
|---|---|---|---|---|
| 1 | Global stylesheet | Three site-wide overrides left by earlier redesigns: every first heading forced to 60px, every section after the first forced to one background colour, and every pale-orange label forced bold with a shadow and ring. The stylesheet also defined most classes twice. | Dashboard, sign-in, checkout and flashcards opened with marketing-sized headings; section backgrounds ignored their own design; small labels looked like buttons. This was the main reason pages looked inconsistent. | Stylesheet rewritten once: one set of tokens, one type scale, no overrides, no duplicate definitions. |
| 2 | Homepage hero | Near full-screen height with two gradients, a hexagon pattern and two floating blurred shapes. At 1440×1800 the headline started 680px down and no exam was visible. | The first screen said nothing about what Finatix offers or how to find an exam. | Hero is now content height: headline, a plain description, one main action, and a grid of all sixteen exam codes that open their course directly. |
| 3 | Homepage length and repetition | 11 sections, 7,585px. "What every course includes" and "The Finatix platform" described the same four features. A four-number statistics strip, a three-step "getting started" list and a separate pillars section added length without new information. | Students scrolled past repeated claims to reach the FAQ. | 7 sections, 4,224px. Duplicates merged, statistics strip and three-step list removed; the pillar structure is shown by the hero grid's column headings. |
| 4 | Entry pages | `/start`, `/start/paper`, `/start/new`, `/cima-journey` and `/why-cima` overlapped. `/start` and `/start/paper` were the exam directory again under different slogans. `/cima-journey` repeated the homepage headline word for word. | Five competing answers to "where do I begin?". | One beginner guide (`/cima-journey`, "Where to start with CIMA") and one page about the qualification (`/why-cima`). `/start` and `/start/paper` redirect to the catalogue keeping any level filter; `/start/new` redirects to the guide. |
| 5 | Dashboard "Continue" | The button on the current-course card opened the course overview, not the lesson. | Returning students needed two more clicks to resume. | "Resume lesson" opens the next lesson; "Course overview" is a secondary button. |
| 6 | Dashboard hierarchy | Greeting used the email prefix as a name at 60px. Three statistic cards repeated numbers already shown in the course card. All four course levels were collapsed. The streak widget sat above study tools. | The courses a student came for were hidden below decoration. | Plain greeting (first name only when one exists), statistic cards removed, the level being studied opens by default, streak moved below tools and results. |
| 7 | Student tool pages | Achievements, Referrals, Notifications, Discussions, Flashcards and Certificates each had a different header: some centred, some uppercase, most with gradient text, one with a 96px top gap. | The study area looked like six different products. | One left-aligned header pattern, sentence case, same spacing. Gradient text removed everywhere. |
| 8 | Course page for enrolled students | The side panel still showed the price, the sales feature list and "Compare access options" to someone already enrolled. | Enrolled students were shown the sales pitch again. | Enrolled students see "You are enrolled", lessons completed and "Continue learning" only. |
| 9 | Course cards | Each card showed the exam code three times (artwork, label and title prefix) above a decorative cover image with empty strips either side. | Harder to scan sixteen cards; no exam type shown. | One code box, exam type (objective test or case study), title without the repeated code, price or "Continue". Cover shown only when a real image exists. |
| 10 | Copy | Slogan headings with an orange second line on nearly every page ("Study your way. Choose your access.", "Let's get you moving forward.", "A better place to focus."), eyebrow labels on most sections, Title Case buttons, results screens saying "You've mastered this material". | Headings did not say what the page was; praise was not supported by the data. | Headings name the page. Eyebrows removed except where they carry information. Results screens state the score and what to review. |

## 2. Design language now in use

Colour tokens (read from the project, orange unchanged at `20 98% 46%` light / `20 98% 50%` dark):

- Neutrals moved from pure grey and pure black to warm off-white (`30 20% 98%`) and charcoal (`20 10% 10%`); dark mode uses a warm near-black (`20 8% 6%`).
- Orange is used for the main action on a view, active states, links and one line of the homepage headline. No orange backgrounds on sections.
- One dark band (`--band`) closes public pages in both themes.

Type: Inter, weights 400–700. Page titles 36/44/52px, section titles 28/34px, study-page titles 28px. Sentence case throughout.

Surfaces: 1px borders and ruled rows do the separating; shadows are minimal; cards no longer lift on hover. Corner radius stays at 8px; badges are rectangular rather than pills.

Removed: hexagon pattern, floating gradient shapes, gradient text, gradient footers and hero fills, glow shadows, lift-on-hover cards, unused 3D scene components and their three.js packages.

Motion: short fades on menus and state changes only; all of it stops under the reduced-motion setting.

Button borders: the travelling hover border stays off, as confirmed on 18 December. Buttons keep a visible keyboard focus ring.

## 3. Student journeys

| Journey | Before | Now | Checked |
|---|---|---|---|
| 1. New to CIMA | Five overlapping pages | Homepage "New to CIMA?" → one guide with three starting points and the four levels in order | Rendered, links followed |
| 2. Knows their exam | Scroll past a full-screen hero, or open the menu | Exam code grid in the first screen; menu and catalogue unchanged | Clicked E2 from the grid → course page |
| 3. Evaluating a course | Course page order was already sound | Side panel renamed "Price and access"; exam type shown | Rendered for P1 (signed out) |
| 4. Register or sign in after choosing | Selected course is remembered by existing logic | Unchanged logic; sign-in page copy and heading size corrected | Rendered only; no account created |
| 5. Checkout and confirmation | — | Heading wording only | Not tested (see below) |
| 6. Returning student | Continue → course overview | Resume lesson → the lesson | Clicked through signed in |
| 7. Targeted practice | — | Unchanged | Not submitted |
| 8. Mock result | Orange gradient banner, trophy, generic praise | Plain result header; states score and what to review | Code only |
| 9. Help and account | Mixed headers | Consistent headers; account menu reordered by use | Rendered signed in |

## 4. Checks run

- 207 automated tests pass (including six regression checks added after the independent review).
- No sideways scrolling and exactly one main heading on 11 public pages at 390, 1024 and 1920 px, light and dark, including reduced motion at 390.
- Old addresses redirect: `/start`, `/start/paper?level=management`, `/start/new`, `/start/case-study`.
- Keyboard focus outline present on text links and buttons.
- Signed-in: dashboard, resume lesson, course page, achievements, referrals, flashcards, account, certificates, notifications, discussions.

## 5. Not tested

- Paying, the payment return screen and access confirmation. Purchasing is currently switched off by the existing readiness guard, and no real payment was to be made.
- Creating an account, completing a profile, password reset and expired sessions.
- Submitting a quiz or mock (it would write results to the live account). The results screens were changed in code and type-checked, not seen rendered.
- Admin screens beyond their heading.
- Tablet portrait widths between 390 and 1024.

## 6. Decisions left for the owner

1. **Paper landing pages** (`/papers/ba1` … `/papers/scs`) overlap with the course pages. They were kept because they hold the sample questions and are indexed. Merging them into the course pages is the next consolidation.
2. **Pricing feature lists** include "Priority support", "Community support", "Downloadable resources" and "Full analytics suite", and the membership checkout lists a Corporate plan with "Dedicated account manager" and "Custom integrations". These come from the product catalogue and were not changed. Each should be confirmed as something Finatix provides.
3. **Refund wording** ("30-day money-back guarantee on all plans") appears in Terms, Help, Pricing and checkout. It was left as the existing policy.
4. **Readiness estimate** is calculated from lessons, quiz and mock results by existing logic and now labelled as an estimate. Whether it belongs on the dashboard is a product choice.
5. **Achievements, leaderboard and referrals** were kept but placed after study tools. Whether a leaderboard suits a professional exam audience is worth deciding.
6. **Legal pages** show "Last updated: January 2025".

## 7. Independent review follow-up

All three review findings were corrected:

- The dashboard now waits for the last-lesson lookup before mounting its course accordion. Regression tests cover a delayed Management lesson and no previous lesson (first enrolled level opens).
- Quiz, mock and exam results no longer unconditionally say the result is saved. A shared status message confirms success only after saving succeeds, shows saving while pending and explains failures without claiming persistence. Four rendered-component tests cover idle, pending, success and failure. No live result was submitted.
- Help answers now name the actual “Create account” and “Your account” controls. Both answers were opened in the preview at 1280×1800. The machine-readable page list now links directly to the beginner guide instead of the retired /start address.

Removed the dashboard's unused former statistics calculations. The final typecheck passed. The full production build passed after these corrections: 44 pages prerendered, zero fallback and zero errors.
