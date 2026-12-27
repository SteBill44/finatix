import { isAllowedAppOrigin } from "./origins.ts";

/**
 * Only allow Stripe to send buyers back to our own checkout return page on an
 * approved origin. Anything else is rejected so the endpoint can't be used as
 * an open redirect.
 */
export function isAllowedReturnUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw.replace("{CHECKOUT_SESSION_ID}", "x"));
  } catch {
    return false;
  }
  const pathOk = url.pathname === "/checkout/return" || url.pathname === "/dashboard";
  return isAllowedAppOrigin(url.origin) && pathOk && !url.username && !url.password;
}

/**
 * Billing-portal return addresses must stay on an approved app origin.
 * Path is unrestricted because the portal is opened from whichever account
 * page the member was using.
 */
export function isAllowedPortalReturnUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return isAllowedAppOrigin(url.origin) && !url.username && !url.password;
}
