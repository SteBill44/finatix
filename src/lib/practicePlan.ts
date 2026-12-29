/**
 * Reference model of the adaptive-practice rules.
 *
 * The rules themselves run in the database (see
 * drizzle/migrations/0009_adaptive_practice_improvements.sql and, for the
 * interactive mix, 0011_practice_live_testing_fixes.sql): smoothed
 * mastery, area weighting, slot allocation and spaced-review ordering. This
 * module states the same rules in plain TypeScript so they can be unit tested
 * and so the app can explain a session; src/test/adaptivePractice.test.ts
 * checks that both sides use the same constants and gives the same results
 * as a trial run against the live database functions.
 */

/** The neutral prior: worth this many answers at 50%. */
export const PRIOR_WEIGHT = 4;
/** Share of the score that comes from the last seven days. */
export const RECENT_BLEND = 0.7;
export const RECENT_WINDOW_DAYS = 7;
export const MIN_SESSION_QUESTIONS = 1;
export const MAX_SESSION_QUESTIONS = 50;
/** A student is in the starter diagnostic until they average this many answers per area. */
export const DIAGNOSTIC_ANSWERS_PER_AREA = 2;
/** Questions answered more recently than this are held back unless needed to fill a session. */
export const COOLDOWN_HOURS = 24;
/** A missed question is the first choice for filling a short session once this old. */
export const MISSED_RETRY_HOURS = 4;
export const OLD_CORRECT_DAYS = 7;

/** Sessions this long or longer aim for a share of interactive questions. */
export const INTERACTIVE_MIN_SESSION = 5;
/** Up to this share of a session prefers interactive questions. */
export const INTERACTIVE_SHARE = 0.2;
/** Question types that count as interactive (hotspots need an image, so they are not pushed). */
export const INTERACTIVE_TYPES = ["drag_drop", "multiple_response", "number_entry"] as const;
/** Only due or unseen interactive questions (review tiers 1 to 3) are swapped in. */
export const INTERACTIVE_MAX_TIER = 3;

const HOUR = 3_600_000;

export function isInteractiveType(questionType: string | null | undefined): boolean {
  return (INTERACTIVE_TYPES as readonly string[]).includes(questionType ?? "multiple_choice");
}

/** How many slots of a session prefer interactive questions: 1 for 5-9, 2 for 10-14, 4 for 20, 10 for 50. */
export function interactiveSlots(count: number | null | undefined): number {
  const n = clampQuestionCount(count);
  return n >= INTERACTIVE_MIN_SESSION ? Math.floor(n * INTERACTIVE_SHARE) : 0;
}

export function clampQuestionCount(count: number | null | undefined): number {
  const n = count === null || count === undefined || !Number.isFinite(count) ? 10 : Math.trunc(count);
  return Math.max(MIN_SESSION_QUESTIONS, Math.min(n, MAX_SESSION_QUESTIONS));
}

const smooth = (correct: number, total: number) =>
  (correct + PRIOR_WEIGHT / 2) / (total + PRIOR_WEIGHT);

/**
 * Mastery as a percentage to one decimal place. Counts are distinct
 * questions, each judged by its most recent answer, so repeating a question
 * cannot inflate the score; blank answers are never counted.
 */
export function smoothedMastery(
  recentTotal: number,
  recentCorrect: number,
  allTotal: number,
  allCorrect: number,
): number {
  let value: number;
  if (!(allTotal > 0)) value = 0.5;
  else if (recentTotal > 0)
    value = RECENT_BLEND * smooth(recentCorrect, recentTotal) + (1 - RECENT_BLEND) * smooth(allCorrect, allTotal);
  else value = smooth(allCorrect, allTotal);
  return Math.round(value * 1000) / 10;
}

/** Weaker areas weigh more; areas with few answers get a small exploration boost. */
export function areaWeight(mastery: number, distinctAnswered: number): number {
  const m = Math.min(Math.max(mastery, 0), 100);
  const n = Math.max(distinctAnswered, 0);
  const weight = 0.1 + (1 - m / 100) + 0.3 * (PRIOR_WEIGHT / (n + PRIOR_WEIGHT));
  return Math.round(weight * 10000) / 10000;
}

export type SessionMode = "focused" | "diagnostic" | "tailored";

export function sessionMode(answeredAttempts: number, coveredAreas: number, hasFocusArea: boolean): SessionMode {
  if (hasFocusArea) return "focused";
  return answeredAttempts < DIAGNOSTIC_ANSWERS_PER_AREA * coveredAreas ? "diagnostic" : "tailored";
}

export interface AreaWeight {
  area: number;
  weight: number;
}

/**
 * Shares a session's questions between areas: one each when there are
 * enough to go round, the rest in proportion to weight (largest remainder),
 * so a large question bank cannot crowd out a small one.
 */
export function allocateSlots(areas: AreaWeight[], count: number): Map<number, number> {
  const n = clampQuestionCount(count);
  const result = new Map<number, number>();
  if (areas.length === 0) return result;
  const base = n >= areas.length ? 1 : 0;
  const remaining = n - base * areas.length;
  const total = areas.reduce((sum, a) => sum + a.weight, 0);
  const shares = areas.map((a) => {
    const share = total > 0 ? (remaining * a.weight) / total : 0;
    return { ...a, floor: Math.floor(share), frac: share - Math.floor(share) };
  });
  let left = n - shares.reduce((sum, s) => sum + base + s.floor, 0);
  const order = [...shares].sort((a, b) => b.frac - a.frac || b.weight - a.weight || a.area - b.area);
  for (const s of shares) result.set(s.area, base + s.floor);
  for (const s of order) {
    if (left <= 0) break;
    result.set(s.area, (result.get(s.area) ?? 0) + 1);
    left--;
  }
  return result;
}

/**
 * Spaced-review tier (lower comes first):
 * 1 missed last time and due · 2 never answered · 3 right over 7 days ago ·
 * 4 right 1-7 days ago · 5 missed 4-24 hours ago · 6 answered in the last 24 hours.
 * Tiers 5 and 6 only fill a session that would otherwise be short.
 */
export function reviewTier(lastCorrect: boolean | null, lastAt: Date | null, now: Date): 1 | 2 | 3 | 4 | 5 | 6 {
  if (!lastAt) return 2;
  const age = now.getTime() - lastAt.getTime();
  if (age < COOLDOWN_HOURS * HOUR) return !lastCorrect && age >= MISSED_RETRY_HOURS * HOUR ? 5 : 6;
  if (!lastCorrect) return 1;
  return age >= OLD_CORRECT_DAYS * 24 * HOUR ? 3 : 4;
}

export interface CandidateQuestion {
  id: string;
  area: number;
  /** Result of the most recent answered attempt; null when never answered. */
  lastCorrect: boolean | null;
  lastAt: Date | null;
  wrongCount: number;
  /** Drag-and-drop, select-all-that-apply or number-entry. */
  interactive?: boolean;
}

/**
 * Picks a session's questions: each area's allocation first (missed and due,
 * then unseen, then older correct ones), then other questions outside the
 * cooldown, and recently answered ones only if the session is still short.
 * In sessions of five or more, up to a fifth of the slots then prefer
 * interactive questions. Returns the ids in pick order; `random` breaks ties.
 */
export function selectQuestions(
  pool: CandidateQuestion[],
  areas: AreaWeight[],
  count: number,
  now: Date,
  random: () => number = Math.random,
): string[] {
  const n = clampQuestionCount(count);
  const allocation = allocateSlots(areas, n);
  const weights = new Map(areas.map((a) => [a.area, a.weight]));
  const everyAreaGetsOne = n >= areas.length;

  const tiered = pool
    .filter((q) => allocation.has(q.area))
    .map((q) => ({ ...q, tier: reviewTier(q.lastCorrect, q.lastAt, now), jitter: random() }));

  const byArea = new Map<number, typeof tiered>();
  for (const q of tiered) byArea.set(q.area, [...(byArea.get(q.area) ?? []), q]);

  const ranked: Array<(typeof tiered)[number] & { rank: number; pass: number; over: number }> = [];
  for (const [area, list] of byArea) {
    list.sort(
      (a, b) =>
        a.tier - b.tier ||
        ([1, 5].includes(a.tier) ? b.wrongCount - a.wrongCount : 0) ||
        (a.tier >= 5 ? (a.lastAt?.getTime() ?? 0) - (b.lastAt?.getTime() ?? 0) : 0) ||
        a.jitter - b.jitter,
    );
    const slots = allocation.get(area) ?? 0;
    list.forEach((q, i) => {
      const rank = i + 1;
      const own = rank <= slots && (q.tier <= 4 || (rank === 1 && everyAreaGetsOne));
      ranked.push({ ...q, rank, pass: own ? 0 : q.tier <= 4 ? 1 : 2, over: rank - slots });
    });
  }

  ranked.sort(
    (a, b) =>
      a.pass - b.pass ||
      (a.pass === 1 ? a.over - b.over : 0) ||
      (a.pass === 2 ? a.tier - b.tier || (a.lastAt?.getTime() ?? 0) - (b.lastAt?.getTime() ?? 0) : 0) ||
      (weights.get(b.area) ?? 0) - (weights.get(a.area) ?? 0) ||
      a.jitter - b.jitter,
  );
  const chosen = ranked.slice(0, n);

  // Interactive mix: while the session is short of its interactive share,
  // swap the lowest-priority multiple-choice pick in an area for a due or
  // unseen interactive question from the same area. The area split is kept
  // and a higher review priority is never displaced.
  let need = interactiveSlots(n) - chosen.filter((q) => q.interactive).length;
  if (need > 0) {
    const chosenIds = new Set(chosen.map((q) => q.id));
    const swaps: Array<{ incoming: (typeof ranked)[number]; outgoingId: string }> = [];
    for (const area of byArea.keys()) {
      const incoming = ranked
        .filter((q) => q.area === area && q.interactive && q.tier <= INTERACTIVE_MAX_TIER && !chosenIds.has(q.id))
        .sort((a, b) => a.tier - b.tier || a.rank - b.rank);
      const outgoing = chosen
        .filter((q) => q.area === area && !q.interactive)
        .sort((a, b) => b.pass - a.pass || b.tier - a.tier || b.rank - a.rank);
      incoming.forEach((q, i) => {
        const out = outgoing[i];
        if (out && out.tier >= q.tier) swaps.push({ incoming: q, outgoingId: out.id });
      });
    }
    swaps.sort(
      (a, b) =>
        a.incoming.tier - b.incoming.tier ||
        (weights.get(b.incoming.area) ?? 0) - (weights.get(a.incoming.area) ?? 0) ||
        a.incoming.jitter - b.incoming.jitter,
    );
    for (const swap of swaps) {
      if (need <= 0) break;
      const at = chosen.findIndex((q) => q.id === swap.outgoingId);
      if (at < 0) continue;
      chosen[at] = swap.incoming;
      need--;
    }
  }

  return chosen.map((q) => q.id);
}
