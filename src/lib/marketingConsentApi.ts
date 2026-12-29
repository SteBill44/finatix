import { supabase } from "@/integrations/supabase/client";
import {
  MARKETING_CONSENT_VERSION,
  clearPendingMarketingConsent,
  parseMarketingConsentState,
  peekPendingMarketingConsent,
  type MarketingConsentSource,
  type MarketingConsentState,
} from "@/lib/marketingConsent";

export async function fetchMyMarketingConsent(): Promise<MarketingConsentState> {
  const { data, error } = await supabase.rpc("get_my_marketing_email_consent");
  if (error) throw error;
  return parseMarketingConsentState(data);
}

export async function recordMarketingConsent(
  optedIn: boolean,
  source: Exclude<MarketingConsentSource, "unsubscribe_link">,
): Promise<MarketingConsentState> {
  const { data, error } = await supabase.rpc("record_marketing_email_consent", {
    p_opted_in: optedIn,
    p_wording_version: MARKETING_CONSENT_VERSION,
    p_source: source,
  });
  if (error) throw error;
  return parseMarketingConsentState({ ...(data as object), recorded: true });
}

/** Apply a choice made before an OAuth redirect, once a session exists. */
export async function applyPendingMarketingConsent(): Promise<void> {
  const pending = peekPendingMarketingConsent();
  if (!pending) return;

  try {
    const current = await fetchMyMarketingConsent();
    // Email signup already recorded the choice in the new-user trigger.
    if (!current.recorded) {
      await recordMarketingConsent(pending.optedIn, pending.source);
    }
  } finally {
    clearPendingMarketingConsent();
  }
}
