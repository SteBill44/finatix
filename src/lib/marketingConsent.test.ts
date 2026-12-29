import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_MARKETING_CONSENT,
  MARKETING_CONSENT_VERSION,
  MARKETING_CONSENT_WORDING,
  canSendEmailOfType,
  clearPendingMarketingConsent,
  isMarketingEmailType,
  isOptedInToMarketing,
  marketingEmailFooter,
  marketingUnsubscribeUrl,
  parseMarketingConsentState,
  peekPendingMarketingConsent,
  rememberPendingMarketingConsent,
  signupConsentMetadata,
} from "./marketingConsent";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("marketing consent defaults", () => {
  it("treats missing and existing-user state as not opted in", () => {
    expect(isOptedInToMarketing(null)).toBe(false);
    expect(isOptedInToMarketing(undefined)).toBe(false);
    expect(isOptedInToMarketing(DEFAULT_MARKETING_CONSENT)).toBe(false);
    expect(parseMarketingConsentState(null).opted_in).toBe(false);
    expect(parseMarketingConsentState({ recorded: false }).recorded).toBe(false);
  });

  it("only treats an explicit true as opted in", () => {
    expect(isOptedInToMarketing({ opted_in: true })).toBe(true);
    expect(parseMarketingConsentState({ opted_in: true, recorded: true }).opted_in).toBe(true);
    expect(parseMarketingConsentState({ opted_in: "yes" }).opted_in).toBe(false);
  });

  it("names Finatix and keeps the choice optional", () => {
    expect(MARKETING_CONSENT_WORDING).toMatch(/Finatix/);
    expect(MARKETING_CONSENT_WORDING).toMatch(/optional/i);
    expect(MARKETING_CONSENT_WORDING).toMatch(/not required to create an account/i);
    expect(MARKETING_CONSENT_WORDING).not.toMatch(/terms/i);
  });
});

describe("pending OAuth consent", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("stores an unticked choice as not opted in", () => {
    rememberPendingMarketingConsent({
      optedIn: false,
      source: "signup_oauth",
      wordingVersion: MARKETING_CONSENT_VERSION,
    });
    expect(peekPendingMarketingConsent()).toEqual({
      optedIn: false,
      source: "signup_oauth",
      wordingVersion: MARKETING_CONSENT_VERSION,
    });
    clearPendingMarketingConsent();
    expect(peekPendingMarketingConsent()).toBeNull();
  });

  it("puts the same version on email signup metadata", () => {
    expect(signupConsentMetadata(false, "signup_email")).toEqual({
      marketing_emails_opt_in: false,
      marketing_consent_wording_version: MARKETING_CONSENT_VERSION,
      marketing_consent_source: "signup_email",
    });
  });
});

describe("marketing email sending rules", () => {
  it("never sends marketing without an opt-in", () => {
    expect(isMarketingEmailType("new_content")).toBe(true);
    expect(canSendEmailOfType("marketing", false)).toBe(false);
    expect(canSendEmailOfType("promotional", false)).toBe(false);
    expect(canSendEmailOfType("newsletter", true)).toBe(true);
  });

  it("leaves transactional and account email unaffected", () => {
    for (const type of ["enrollment", "completion", "progress_reminder", "badge_earned", "password_reset", "receipt"]) {
      expect(canSendEmailOfType(type, false)).toBe(true);
    }
  });

  it("builds a working unsubscribe link and footer", () => {
    const url = marketingUnsubscribeUrl("https://finatix.io", "abc123tokenvalue");
    expect(url).toBe("https://finatix.io/unsubscribe?token=abc123tokenvalue");
    expect(marketingEmailFooter("https://finatix.io", "abc123tokenvalue")).toContain(url);
    expect(marketingEmailFooter("https://finatix.io", "abc123tokenvalue")).toMatch(/Finatix/);
  });
});

describe("consent is offered on every account-creation path", () => {
  it("shows an unticked optional checkbox on email signup, separate from terms", () => {
    const signup = read("src/components/auth/SignupForm.tsx");
    expect(signup).toContain("MarketingConsentCheckbox");
    expect(signup).toContain("useState(false)");
    expect(signup).toContain("signup_email");
    expect(signup).not.toMatch(/required.*marketing|marketing.*required/i);
    expect(signup).toContain("SocialSignInButtons");
    expect(signup).toContain("captureMarketingChoice");
  });

  it("asks OAuth users who still need a profile, including after checkout", () => {
    const complete = read("src/pages/CompleteProfile.tsx");
    expect(complete).toContain("MarketingConsentCheckbox");
    expect(complete).toContain("complete_profile");
    const checkoutReturn = read("src/pages/CheckoutReturn.tsx");
    expect(checkoutReturn).toContain("/auth?mode=signup");
    expect(checkoutReturn).toMatch(/marketing emails/i);
  });

  it("lets users change or withdraw consent in account settings", () => {
    const account = read("src/pages/ManageAccount/index.tsx");
    expect(account).toContain("MarketingEmailsSection");
    const section = read("src/pages/ManageAccount/MarketingEmailsSection.tsx");
    expect(section).toContain("account_settings");
    expect(section).toContain("recordMarketingConsent");
  });

  it("records consent in the database with RLS and no client table writes", () => {
    const sql = read("supabase/migrations/20261229180000_marketing_email_consent.sql");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("REVOKE ALL ON public.marketing_email_consent FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("record_marketing_email_consent");
    expect(sql).toContain("Existing users have no row and are treated as not opted in");
    expect(sql).toContain(MARKETING_CONSENT_WORDING);
    expect(sql).toContain("unsubscribe_marketing_email");
  });

  it("describes marketing use in the privacy policy", () => {
    const privacy = read("src/pages/PrivacyPolicy.tsx");
    expect(privacy).toMatch(/Marketing emails/);
    expect(privacy).toMatch(/opt in/i);
    expect(privacy).toMatch(/withdraw/i);
  });
});
