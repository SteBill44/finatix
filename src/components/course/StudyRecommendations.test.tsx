import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import StudyRecommendations from "./StudyRecommendations";

describe("StudyRecommendations", () => {
  it("opens the real lesson route instead of /lesson/:id", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/courses/ba2"]}>
        <Routes>
          <Route
            path="/courses/ba2"
            element={
              <StudyRecommendations
                courseId="course-1"
                courseSlug="ba2-management-accounting"
                overallScore={40}
                weakAreas={[
                  {
                    type: "lesson",
                    title: "Cash Budgets and Forecasting",
                    score: 0,
                    recommendation: "Complete this lesson",
                    priority: "high",
                    lessonId: "lesson-10",
                  },
                ]}
              />
            }
          />
          <Route path="/courses/:courseId/lesson/:lessonId" element={<p>Lesson opened</p>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /Go to Lesson/ }));
    expect(screen.getByText("Lesson opened")).toBeInTheDocument();
  });
});
