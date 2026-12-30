import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migration = read("drizzle/migrations/0018_course_access_requires_enrollment.sql");
const submitQuiz = read("supabase/functions/submit-quiz/index.ts");
const certificate = read("supabase/functions/generate-certificate/index.ts");
const webhook = read("supabase/functions/payments-webhook/index.ts");
const flat = (sql: string) => sql.replace(/\s+/g, " ");

describe("course access requires enrollment and a current right", () => {
  it("rewrites has_course_access so paid users and members must be enrolled", () => {
    const sql = flat(migration);
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.has_course_access");
    expect(sql).toContain("FROM public.enrollments e WHERE e.user_id = _user_id AND e.course_id = _course_id");
    expect(sql).toContain("public.is_free_course(_course_id) OR public.has_paid_entitlement(_user_id, _course_id)");
    expect(sql).toContain("public.has_role(_user_id, 'admin'::app_role) OR public.is_master_admin(_user_id)");
  });

  it("treats Unlimited Bundle as lifetime access and enrolls later courses", () => {
    const sql = flat(migration);
    expect(sql).toContain("p.price_id = 'complete_cima_bundle_onetime'");
    expect(sql).toContain("CREATE TRIGGER enroll_lifetime_members_on_course_insert");
    expect(sql).toContain("INSERT INTO public.enrollments (user_id, course_id)");
  });

  it("backfills missing enrollments for current paid buyers without deleting progress", () => {
    const sql = flat(migration);
    expect(sql).toContain("ON CONFLICT (user_id, course_id) DO NOTHING");
    expect(sql).not.toContain("DELETE FROM public.lesson_progress");
    expect(sql).not.toContain("DELETE FROM public.enrollments");
  });

  it("opens lesson videos and resource files through has_course_access", () => {
    const sql = flat(migration);
    expect(sql).toContain("AND public.has_course_access(auth.uid(), l.course_id)");
    expect(sql).not.toContain("JOIN public.enrollments e ON e.course_id = l.course_id");
  });

  it("ends membership access after a full refund", () => {
    expect(flat(migration)).toContain("CREATE OR REPLACE FUNCTION public.revoke_membership_access");
    expect(webhook).toContain("revoke_membership_access");
    expect(webhook).toContain("revokeMembershipAccess");
  });

  it("makes submit-quiz and generate-certificate use has_course_access", () => {
    expect(submitQuiz).toContain('rpc("has_course_access"');
    expect(submitQuiz).not.toContain('.from("enrollments")');
    expect(certificate).toContain('rpc("has_course_access"');
  });
});
