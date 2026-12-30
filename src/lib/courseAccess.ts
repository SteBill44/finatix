import { LIFETIME_BUNDLE_PRICE_ID } from "@/lib/membership";

const CURRENT_PURCHASE_STATUSES = new Set(["paid", "complete", "completed"]);

export interface PurchaseLike {
  course_id: string | null;
  price_id: string | null;
  status: string;
  refunded_at: string | null;
  disputed_at: string | null;
  environment?: string | null;
}

export interface EnrollmentLike {
  course_id: string;
  granted_by_admin?: boolean;
}

export function purchaseIsCurrent(purchase: PurchaseLike): boolean {
  return (
    CURRENT_PURCHASE_STATUSES.has(purchase.status) &&
    purchase.refunded_at == null &&
    purchase.disputed_at == null
  );
}

export function hasLifetimeAccess(purchases: PurchaseLike[]): boolean {
  return purchases.some(
    (purchase) =>
      purchase.price_id === LIFETIME_BUNDLE_PRICE_ID && purchaseIsCurrent(purchase),
  );
}

export function hasPaidCoursePurchase(purchases: PurchaseLike[], courseId: string): boolean {
  return purchases.some(
    (purchase) => purchase.course_id === courseId && purchaseIsCurrent(purchase),
  );
}

export function hasCurrentCourseRight(options: {
  courseId: string;
  isFreeCourse: boolean;
  isAdmin: boolean;
  membershipActive: boolean;
  enrollment?: EnrollmentLike | null;
  purchases: PurchaseLike[];
}): boolean {
  if (options.isAdmin) return true;
  if (options.isFreeCourse) return true;
  if (options.enrollment?.granted_by_admin) return true;
  if (options.membershipActive) return true;
  if (hasLifetimeAccess(options.purchases)) return true;
  return hasPaidCoursePurchase(options.purchases, options.courseId);
}

/** Material opens only when the learner is enrolled and still has a current right. */
export function hasCourseAccess(options: {
  courseId: string;
  isFreeCourse: boolean;
  isAdmin: boolean;
  membershipActive: boolean;
  enrollment?: EnrollmentLike | null;
  purchases: PurchaseLike[];
}): boolean {
  if (options.isAdmin) return true;
  if (!options.enrollment) return false;
  return hasCurrentCourseRight(options);
}
