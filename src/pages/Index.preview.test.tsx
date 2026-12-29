import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import StudyWorkspacePreview from "@/components/home/StudyWorkspacePreview";
import WhyFinatix from "@/components/home/WhyFinatix";

describe("homepage study preview", () => {
  it("shows the three workspace views without a database call", () => {
    render(
      <MemoryRouter>
        <StudyWorkspacePreview />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Inside a Finatix course" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Lessons" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Practice" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Flashcards" })).toBeInTheDocument();
    expect(screen.getByText("Role of the finance function")).toBeInTheDocument();
    expect(screen.getByText("E1 · Operational")).toBeInTheDocument();
  });

  it("states the self-paced offer in plain language", () => {
    render(<WhyFinatix />);
    expect(screen.getByRole("heading", { name: "For self-paced CIMA study" })).toBeInTheDocument();
    expect(screen.getByText(/BA1 to BA4 are free with an account/)).toBeInTheDocument();
    expect(screen.getByText(/one-off payments/)).toBeInTheDocument();
  });
});
