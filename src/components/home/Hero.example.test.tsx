import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Hero from "./Hero";

describe("homepage hero example dashboard", () => {
  it("keeps the existing headline and buttons beside a labelled BA2 sample", () => {
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("LAUNCH YOUR CAREER IN");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("MANAGEMENT ACCOUNTING");
    expect(screen.getByRole("link", { name: /Browse all exams/ })).toHaveAttribute("href", "/courses");
    expect(screen.getByRole("link", { name: /New to CIMA/ })).toHaveAttribute("href", "/cima-journey");
    expect(screen.getByText("Example course dashboard")).toBeInTheDocument();
    expect(screen.getByText("Sample figures")).toBeInTheDocument();
    expect(screen.getByText("BA2 – Fundamentals of Management Accounting")).toBeInTheDocument();
    expect(screen.getByText("Cash Budgets and Forecasting")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start Lesson/ })).toHaveAttribute("href", "/courses/ba2-management-accounting");
    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(screen.getByText("Needs Work")).toBeInTheDocument();
  });
});
