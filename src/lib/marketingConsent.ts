/**
 * Marketing email consent for UK GDPR and PECR.
 *
 * The checkbox is optional, unticked by default, and separate from creating
 * an account. Existing users with no recorded choice are treated as not
 * opted in. Keep WORDING in step with marketing_consent_wording() in SQL.
 */

export const MARKETING_CONSENT_VERSION = "2026-12-29";

export const MARKETING_CONSENT_WORDING =
  "Yes, I want Finatix to email me about courses, offers and study tips. I can unsubscribe at any time. This is optional and is not required to create an account.";

export const MARKETING_CONSENT_SOURCES = [
  "signup_email",
  "signup_oauth",
  "complete_profile",
  "account_settings",
  "unsubscribe_link",
  "checkout_account",
] as const;

export type MarketingConsentSource = (typeof MARKETING_CONSENT_SOURCES)[number];

export const PENDING_MARKETING_CONSENT_KEY = "finatix_pending_marketing_consent";

export interface MarketingConsentState {
  opted_in: boolean;
  recorded: boolean;
  wording_version: string | null;
  wording: string | null;
  source: string | null;
  decided_at: string | null;
}

export interface PendingMarketingConsent {
  optedIn: boolean;
  source: Extract<MarketingConsentSource, "signup_oauth" | "signup_email" | "checkout_account">;
  wordingVersion: string;
}

export const DEFAULT_MARKETING_CONSENT: MarketingConsentState = {
  opted_in: false,
  recorded: false,
  wording_version: null,
  wording: null,
  source: null,
  decided_at: null,
};

export function isMarketingConsentSource(value: string): value is MarketingConsentSource {
  return (MARKETING_CONSENT_SOURCES as readonly string[]).includes(value);
}

/** Existing users, missing rows and failed reads all mean "do not send marketing". */
export function isOptedInToMarketing(state?: Pick<MarketingConsentState, "opted_in"> | null): boolean {
  return state?.opted_in === true;
}

export function parseMarketingConsentState(value: unknown): MarketingConsentState {
  if (!value || typeof value !== "object") return { ...DEFAULT_MARKETING_CONSENT };
  const row = value as Record<string, unknown>;
  return {
    opted_in: row.opted_in === true,
    recorded: row.recorded === true,
    wording_version: typeof row.wording_version === "string" ? row.wording_version : null,
    wording: typeof row.wording === "string" ? row.wording : null,
    source: typeof row.source === "string" ? row.source : null,
    decided_at: typeof row.decided_at === "string" ? row.decided_at : null,
  };
}

export function rememberPendingMarketingConsent(pending: PendingMarketingConsent): void {
  sessionStorage.setItem(PENDING_MARKETING_CONSENT_KEY, JSON.stringify(pending));
}

export function peekPendingMarketingConsent(): PendingMarketingConsent | null {
  try {
    const raw = sessionStorage.getItem(PENDING_MARKETING_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingMarketingConsent>;
    if (typeof parsed.optedIn !== "boolean") return null;
    if (parsed.source !== "signup_oauth" && parsed.source !== "signup_email" && parsed.source !== "checkout_account") {
      return null;
    }
    if (parsed.wordingVersion !== MARKETING_CONSENT_VERSION) return null;
    return {
      optedIn: parsed.optedIn,
      source: parsed.source,
      wordingVersion: parsed.wordingVersion,
    };
  } catch {
    return null;
  }
}

export function clearPendingMarketingConsent(): void {
  sessionStorage.removeItem(PENDING_MARKETING_CONSENT_KEY);
}

export function signupConsentMetadata(optedIn: boolean, source: PendingMarketingConsent["source"]) {
  return {
    marketing_emails_opt_in: optedIn,
    marketing_consent_wording_version: MARKETING_CONSENT_VERSION,
    marketing_consent_source: source,
  };
}

const MARKETING_EMAIL_TYPES = new Set([
  "marketing",
  "promotional",
  "newsletter",
  "new_content",
  "offer",
  "campaign",
]);

const TRANSACTIONAL_EMAIL_TYPES = new Set([
  "enrollment",
  "completion",
  "progress_reminder",
  "badge_earned",
  "account",
  "password_reset",
  "receipt",
  "security",
]);

export function isMarketingEmailType(type: string): boolean {
  return MARKETING_EMAIL_TYPES.has(type);
}

export function isTransactionalEmailType(type: string): boolean {
  return TRANSACTIONAL_EMAIL_TYPES.has(type);
}

/** Marketing mail may go only to users who opted in. Transactional mail is unaffected. */
export function canSendEmailOfType(type: string, optedIn: boolean): boolean {
  if (isMarketingEmailType(type)) return optedIn === true;
  return true;
}

export function marketingUnsubscribePath(token: string): string {
  return `/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function marketingUnsubscribeUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, "")}${marketingUnsubscribePath(token)}`;
}

export function marketingEmailFooter(origin: string, token: string): string {
  return (
    "You are receiving this because you asked Finatix to email you about courses, offers and study tips. " +
    `Unsubscribe: ${marketingUnsubscribeUrl(origin, token)}`
  );
}
