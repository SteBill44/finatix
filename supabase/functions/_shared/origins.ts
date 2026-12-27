/**
 * The only browser origins the Finatix app is served from. Used for CORS and
 * for checking where the payment provider may send buyers back to.
 */
const EXACT_ORIGINS = new Set([
  "https://finatix.io",
  "https://www.finatix.io",
  "https://finatix.lovable.app",
]);

const ORIGIN_PATTERNS = [
  // Lovable preview and draft preview hosts for this project only
  /^https:\/\/[a-z0-9-]+--5702bce9-cae6-49fe-a331-a24217d805f0\.lovable\.app$/,
  /^https:\/\/5702bce9-cae6-49fe-a331-a24217d805f0\.lovableproject\.com$/,
  // Local development. Anchored, so "http://localhost.evil.example" fails.
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/,
];

export const DEFAULT_APP_ORIGIN = "https://finatix.io";

export function isAllowedAppOrigin(origin: string): boolean {
  if (!origin) return false;
  return EXACT_ORIGINS.has(origin) || ORIGIN_PATTERNS.some((p) => p.test(origin));
}
