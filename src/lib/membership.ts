/** Membership status rules shared by the website. These match the database. */

export const LIFETIME_BUNDLE_PRICE_ID = "complete_cima_bundle_onetime";

export interface MembershipLike {
  status: string;
  current_period_end: string | null;
}

const IN_DATE_STATUSES = new Set(["active", "trialing"]);

/**
 * A membership is in date while Stripe reports active or trialing and the
 * paid period has not ended. Cancelled members keep access until the end of
 * the period they already paid for. past_due is not in date.
 */
export function membershipIsActive(
  subscription: MembershipLike | null | undefined,
  now = Date.now(),
): boolean {
  if (!subscription) return false;

  const periodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end).getTime()
    : null;
  const periodInFuture = periodEnd == null || periodEnd > now;

  if (subscription.status === "canceled") {
    return periodEnd != null && periodEnd > now;
  }

  return IN_DATE_STATUSES.has(subscription.status) && periodInFuture;
}
