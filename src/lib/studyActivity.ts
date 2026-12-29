/** Local calendar day as YYYY-MM-DD (never the UTC day, which is off by one near midnight). */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** A stored timestamp or plain date as a local calendar day. Plain dates are not shifted by time zone. */
function toLocalDay(value: string): Date | null {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const parsed = plain
    ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3]))
    : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

/**
 * Whole calendar days since the most recent activity across every source
 * (lessons, quizzes, practice, study sessions, streak). Null when there is none.
 */
export function daysSinceLatestActivity(
  timestamps: Array<string | null | undefined>,
  now: Date = new Date(),
): number | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let latest: number | null = null;
  timestamps.forEach((value) => {
    if (!value) return;
    const day = toLocalDay(value);
    if (!day) return;
    if (latest === null || day.getTime() > latest) latest = day.getTime();
  });
  if (latest === null) return null;
  return Math.max(0, Math.round((today - latest) / 86_400_000));
}

/** "today", "yesterday" or "N days ago". */
export function describeDaysAgo(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

/**
 * The streak that still counts today: it is only alive when the last study
 * day was today or yesterday.
 */
export function effectiveStreak(
  currentStreak: number | null | undefined,
  lastActivityDate: string | null | undefined,
  now: Date = new Date(),
): number {
  const streak = currentStreak ?? 0;
  if (streak <= 0 || !lastActivityDate) return 0;
  const days = daysSinceLatestActivity([lastActivityDate], now);
  return days !== null && days <= 1 ? streak : 0;
}

export interface StreakDay {
  key: string;
  label: string;
  isToday: boolean;
  /** A day the streak actually covers. */
  isStudied: boolean;
}

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

/**
 * This week (Sunday to Saturday) with exactly the days the streak covers
 * marked: a streak of N covers the N days ending on the last study day.
 */
export function streakWeek(
  currentStreak: number | null | undefined,
  lastActivityDate: string | null | undefined,
  now: Date = new Date(),
): StreakDay[] {
  const streak = effectiveStreak(currentStreak, lastActivityDate, now);
  const studied = new Set<string>();
  const last = lastActivityDate ? toLocalDay(lastActivityDate) : null;
  if (last) {
    for (let i = 0; i < streak; i++) {
      studied.add(localDateKey(new Date(last.getFullYear(), last.getMonth(), last.getDate() - i)));
    }
  }
  const todayKey = localDateKey(now);
  return DAY_LABELS.map((label, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + index);
    const key = localDateKey(day);
    return { key, label, isToday: key === todayKey, isStudied: studied.has(key) };
  });
}

/** Query key for the signed-in student's streak; refreshed after a lesson or quiz completes. */
export const STREAK_QUERY_KEY = ["user_streak"] as const;

/** The one streak rule, shown wherever the streak is explained. */
export const STREAK_RULE = "Complete a lesson or a quiz each day to keep your streak";
