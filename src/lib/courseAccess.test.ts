import { describe, expect, it } from "vitest";
import { hasCourseAccess, hasCurrentCourseRight, hasLifetimeAccess } from "@/lib/courseAccess";
import { membershipIsActive } from "@/lib/membership";

const paidPurchase = {
  course_id: "e1",
  price_id: "course_e1_managing_finance_onetime",
  status: "paid",
  refunded_at: null,
  disputed_at: null,
};

const lifetimePurchase = {
  course_id: "e1",
  price_id: "complete_cima_bundle_onetime",
  status: "paid",
  refunded_at: null,
  disputed_at: null,
};

describe("membershipIsActive", () => {
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();

  it("matches the database in-date rule", () => {
    expect(membershipIsActive({ status: "active", current_period_end: future })).toBe(true);
    expect(membershipIsActive({ status: "trialing", current_period_end: future })).toBe(true);
    expect(membershipIsActive({ status: "canceled", current_period_end: future })).toBe(true);
    expect(membershipIsActive({ status: "past_due", current_period_end: future })).toBe(false);
    expect(membershipIsActive({ status: "active", current_period_end: past })).toBe(false);
    expect(membershipIsActive({ status: "canceled", current_period_end: past })).toBe(false);
  });
});

describe("course access", () => {
  it("lets admins in without an enrollment", () => {
    expect(hasCourseAccess({
      courseId: "e1",
      isFreeCourse: false,
      isAdmin: true,
      membershipActive: false,
      enrollment: null,
      purchases: [],
    })).toBe(true);
  });

  it("requires enrollment even when the learner has a current right", () => {
    expect(hasCurrentCourseRight({
      courseId: "e2",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: true,
      purchases: [],
    })).toBe(true);
    expect(hasCourseAccess({
      courseId: "e2",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: true,
      enrollment: null,
      purchases: [],
    })).toBe(false);
  });

  it("keeps a separately purchased course after membership ends", () => {
    expect(hasCourseAccess({
      courseId: "e1",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: false,
      enrollment: { course_id: "e1" },
      purchases: [paidPurchase],
    })).toBe(true);
    expect(hasCourseAccess({
      courseId: "e2",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: false,
      enrollment: { course_id: "e2" },
      purchases: [paidPurchase],
    })).toBe(false);
  });

  it("treats a current Unlimited Bundle purchase as a right to every course", () => {
    expect(hasLifetimeAccess([lifetimePurchase])).toBe(true);
    expect(hasCourseAccess({
      courseId: "new-course",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: false,
      enrollment: { course_id: "new-course" },
      purchases: [lifetimePurchase],
    })).toBe(true);
  });

  it("does not keep access from a refunded purchase", () => {
    expect(hasCourseAccess({
      courseId: "e1",
      isFreeCourse: false,
      isAdmin: false,
      membershipActive: false,
      enrollment: { course_id: "e1" },
      purchases: [{ ...paidPurchase, status: "refunded", refunded_at: new Date().toISOString() }],
    })).toBe(false);
  });
});
