import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
});

vi.mock("@/hooks/usePerformanceMonitoring", () => ({
  usePerformanceMetrics: () => ({
    data: {
      totalRequests: 12,
      enrollmentCount: 1,
      quizAttemptCount: 2,
      lessonCompletionCount: 3,
      uniqueUsers: 4,
      totalRegisteredUsers: 9,
      newUsers: 1,
      errorRate: 0,
      errorCount: 0,
      chartData: [],
      slowestEndpoints: [],
    },
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/hooks/useVisitorTrends", () => ({
  useVisitorTrends: () => ({ data: [], isLoading: false }),
}));

import { PerformanceMonitoring } from "./PerformanceMonitoring";

afterEach(() => cleanup());

describe("admin performance presence counter", () => {
  it("shows that live visitor counts are retired instead of a zero", () => {
    render(<PerformanceMonitoring />);

    expect(screen.getByText("Live visitor counts retired")).toBeInTheDocument();
    expect(screen.queryByText("On Site Now")).not.toBeInTheDocument();
    expect(screen.queryByText("Logged In Users")).not.toBeInTheDocument();
    expect(screen.getByText("No historical visitor snapshots are stored.")).toBeInTheDocument();
  });
});
