import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SyllabusMasteryPanel } from "./SyllabusMasteryPanel";

const areas = [
  { index: 0, title: "A: Role of management accounting", score: 85, attempted: 12 },
  { index: 1, title: "B: Cost behaviour, overheads and costing methods", score: 0, attempted: 0 },
  { index: 2, title: "C: Budgets, variances and integrated accounts", score: 42, attempted: 8 },
];

describe("SyllabusMasteryPanel", () => {
  it("shows placeholders while loading and never claims the map is empty", () => {
    render(
      <MemoryRouter>
        <SyllabusMasteryPanel areas={[]} loading />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText("Loading syllabus mastery")).toBeInTheDocument();
    expect(screen.queryByText("Your mastery map is empty")).not.toBeInTheDocument();
    expect(screen.getByText("Loading mastery…")).toBeInTheDocument();
  });

  it("offers retry when mastery fails to load", () => {
    const onRetry = vi.fn();
    render(
      <MemoryRouter>
        <SyllabusMasteryPanel areas={areas} error onRetry={onRetry} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Syllabus mastery could not be loaded.");
    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalled();
  });

  it("labels unpractised areas and links each area to filtered practice", () => {
    render(
      <MemoryRouter>
        <SyllabusMasteryPanel areas={areas} courseSlug="ba2-management-accounting" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Not practised yet")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Role of management accounting/ })).toHaveAttribute(
      "href",
      "/practice/ba2-management-accounting?area=0",
    );
    expect(screen.getByRole("link", { name: "Practise weak areas" })).toHaveAttribute(
      "href",
      "/practice/ba2-management-accounting",
    );
  });

  it("asks new students to start practising", () => {
    render(
      <MemoryRouter>
        <SyllabusMasteryPanel
          areas={areas.map((area) => ({ ...area, attempted: 0, score: 0 }))}
          courseSlug="ba2-management-accounting"
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Start practising" })).toHaveAttribute(
      "href",
      "/practice/ba2-management-accounting",
    );
  });
});
