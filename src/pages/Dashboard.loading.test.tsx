import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Dashboard from "./Dashboard";

const state = vi.hoisted(() => ({ loading: true, lastLesson: null as null | { course_id: string; lesson_id: string } }));
vi.mock("@/hooks/useCourseAccess", () => ({
  useCourseAccess: () => ({ hasAccess: () => true, isLoading: false }),
}));
vi.mock("@/hooks/useStudentProgress", () => ({
  useCourses: () => ({ data: [
    { id: "cert", price: 0 },
    { id: "mgmt", price: 199 },
  ] }),
  useEnrollments: () => ({ isLoading: false, data: [
    { id: "a", course_id: "cert", courses: { title: "BA1 Economics", level: "certificate" } },
    { id: "b", course_id: "mgmt", courses: { title: "E2 Managing Performance", level: "management" } },
  ] }),
  useQuizAttempts: () => ({ data: [] }),
  useLastAccessedLesson: () => ({ data: state.lastLesson, isLoading: state.loading }),
}));
vi.mock("@/hooks/useQuizzes", () => ({ useQuizInfo: () => ({ data: {} }) }));
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/useOnboarding", () => ({ useOnboarding: () => ({ showOnboarding: false }) }));
vi.mock("@/hooks/useFirstSignIn", () => ({ useFirstSignIn: () => ({ isLoading: false, isFirstSignIn: false }) }));
vi.mock("@/components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/onboarding/OnboardingModal", () => ({ default: () => null }));
vi.mock("@/components/dashboard/CurrentCourseCard", () => ({ default: () => null }));
vi.mock("@/components/dashboard/StreakWidget", () => ({ default: () => null }));
vi.mock("@/components/dashboard/CourseProgressRow", () => ({ default: () => <span>Course row</span> }));

afterEach(() => { cleanup(); state.loading = true; state.lastLesson = null; });
describe("dashboard default level on a cold load", () => {
  it("waits for the last lesson before opening the student's level", () => {
    const { rerender } = render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(screen.queryByRole("button", { name: /Certificate/ })).not.toBeInTheDocument();
    state.loading = false;
    state.lastLesson = { course_id: "mgmt", lesson_id: "lesson" };
    rerender(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Management/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /Certificate/ })).toHaveAttribute("aria-expanded", "false");
  });
  it("opens the first enrolled level when there is no last lesson", () => {
    state.loading = false;
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Certificate/ })).toHaveAttribute("aria-expanded", "true");
  });
});