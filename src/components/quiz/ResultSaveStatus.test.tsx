import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ResultSaveStatus from "./ResultSaveStatus";

afterEach(cleanup);
describe("result saving feedback", () => {
  it("does not claim success before saving starts", () => {
    render(<ResultSaveStatus status="idle" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  it("shows saving rather than saved while the request runs", () => {
    render(<ResultSaveStatus status="pending" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saving your result…");
    expect(screen.queryByText("Your result is saved.")).not.toBeInTheDocument();
  });
  it("confirms saving only after success", () => {
    render(<ResultSaveStatus status="success" />);
    expect(screen.getByRole("status")).toHaveTextContent("Your result is saved.");
  });
  it("shows failed saving without hiding local results", () => {
    render(<ResultSaveStatus status="error" />);
    expect(screen.getByRole("status")).toHaveTextContent("Your result could not be saved.");
    expect(screen.queryByText("Your result is saved.")).not.toBeInTheDocument();
  });
});