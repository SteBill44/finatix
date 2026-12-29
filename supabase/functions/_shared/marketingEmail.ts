/**
 * Marketing email rules shared by senders. Keep in step with src/lib/marketingConsent.ts.
 * Missing consent always means do not send marketing. Transactional mail is unaffected.
 */

export const MARKETING_CONSENT_VERSION = "2026-12-29";

const MARKETING_EMAIL_TYPES = new Set([
  "marketing",
  "promotional",
  "newsletter",
  "new_content",
  "offer",
  "campaign",
]);

export function isMarketingEmailType(type: string): boolean {
  return MARKETING_EMAIL_TYPES.has(type);
}

export function canSendEmailOfType(type: string, optedIn: boolean): boolean {
  if (isMarketingEmailType(type)) return optedIn === true;
  return true;
}

export function marketingUnsubscribeUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, "")}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function marketingEmailFooter(origin: string, token: string): string {
  return (
    "You are receiving this because you asked Finatix to email you about courses, offers and study tips. " +
    `Unsubscribe: ${marketingUnsubscribeUrl(origin, token)}`
  );
}

export function listUnsubscribeHeaders(origin: string, token: string): Record<string, string> {
  const url = marketingUnsubscribeUrl(origin, token);
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}
