import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ExamDirectory from "./ExamDirectory";
import { EXAM_GROUPS, examName } from "@/lib/examPresentation";
import { PAPERS } from "@/lib/papers";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

const renderDirectory = (standalone = false) =>
  render(
    <MemoryRouter>
      <ExamDirectory standalone={standalone} />
    </MemoryRouter>,
  );

describe("homepage Courses directory", () => {
  it("lists every exam from PAPERS through the four presentation groups", () => {
    renderDirectory();
    expect(screen.getByRole("heading", { name: "Courses" })).toBeInTheDocument();
    for (const group of EXAM_GROUPS) {
      expect(screen.getByRole("link", { name: group.label })).toHaveAttribute("href", `/courses?level=${group.level}`);
      for (const exam of group.exams) {
        const link = screen.getByRole("link", { name: `${exam.code} ${examName(exam)}` });
        expect(link).toHaveAttribute("href", `/courses/${exam.courseSlug}`);
        expect(link).toHaveTextContent(exam.code);
        expect(link).toHaveTextContent(exam.kind === "case-study" ? "Case study" : examName(exam));
      }
    }
    expect(screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("/courses/"))).toHaveLength(PAPERS.length);
  });

  it("keeps the free Certificate note and sends Browse all exams to /courses", () => {
    renderDirectory();
    expect(screen.getByText("Certificate courses are free with an account.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse all exams" })).toHaveAttribute("href", "/courses");
  });

  it("hides the catalogue actions in standalone mode", () => {
    renderDirectory(true);
    expect(screen.queryByRole("link", { name: "Browse all exams" })).not.toBeInTheDocument();
    expect(screen.queryByText("Certificate courses are free with an account.")).not.toBeInTheDocument();
  });

  it("shortens case-study tiles without changing their destinations", () => {
    renderDirectory();
    expect(screen.getByRole("link", { name: "BA1 Business Economics" })).toHaveTextContent("Business Economics");
    expect(screen.getByRole("link", { name: "OCS Operational Case Study" })).toHaveAttribute("href", "/courses/ocs-operational-case-study");
    expect(screen.getByRole("link", { name: "OCS Operational Case Study" })).toHaveTextContent("Case study");
    expect(screen.getAllByText("Case study")).toHaveLength(3);
  });
});

describe("homepage Courses layout", () => {
  const css = read("src/index.css");
  const source = read("src/components/exams/ExamDirectory.tsx");

  it("uses wrapping exam names and never clips them", () => {
    expect(source).toContain("exam-directory-name");
    expect(source).not.toMatch(/truncate|line-clamp-|text-ellipsis|whitespace-nowrap/);
    expect(css).toMatch(/\.exam-directory-name \{[^}]*overflow-wrap: break-word;/);
    expect(css).toMatch(/\.exam-directory-exam \{[^}]*min-width: 0;/);
  });

  it("keeps the four-panel, two-panel and stacked phone layouts", () => {
    for (const level of ["certificate", "operational", "management", "strategic"]) {
      expect(source).toContain(`exam-directory-panel-${level}`);
      expect(css).toContain(`.exam-directory-panel-${level}`);
    }
    expect(css).toMatch(/\.exam-directory-grid \{\s*display: grid;\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/@media \(max-width: 1023px\) \{[\s\S]*\.exam-directory-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
    expect(css).toMatch(/@media \(max-width: 639px\) \{[\s\S]*\.exam-directory-grid \{ grid-template-columns: minmax\(0, 1fr\);/);
    expect(css).toMatch(/@media \(max-width: 639px\) \{[\s\S]*\.exam-directory-list \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  });

  it("gives exam tiles and the catalogue button a 44px minimum tap size on phones", () => {
    expect(css).toMatch(/\.exam-directory-all \{[^}]*min-height: 44px;/);
    expect(css).toMatch(/@media \(max-width: 639px\) \{[\s\S]*\.exam-directory-exam \{[\s\S]*min-height: 44px;/);
  });

  it("shows a visible keyboard focus ring on directory links", () => {
    expect(css).toMatch(/\.exam-directory a:focus-visible \{\s*outline: 2px solid hsl\(var\(--courses-panel-ink\)\);/);
    expect(css).toContain(".exam-directory .exam-directory-all:focus-visible");
  });

  it("keeps Courses text at 4.5:1 or better in both themes", () => {
    const token = (block: string, name: string) => {
      const match = block.match(new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
      expect(match, name).toBeTruthy();
      return [Number(match![1]), Number(match![2]), Number(match![3])] as const;
    };
    const lin = (c: number) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = ([h, s, l]: readonly [number, number, number]) => {
      const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        return l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      };
      const [r, g, b] = [f(0), f(8), f(4)].map((channel) => lin(channel * 255));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: readonly [number, number, number], b: readonly [number, number, number]) => {
      const [lighter, darker] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (lighter + 0.05) / (darker + 0.05);
    };
    const light = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
    const dark = css.slice(css.indexOf(".dark {"), css.indexOf("@layer base {\n  * {"));
    for (const [theme, block] of [["light", light], ["dark", dark]] as const) {
      expect(contrast(token(block, "courses-fg"), token(block, "courses-bg")), `${theme} heading`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(block, "courses-muted"), token(block, "courses-bg")), `${theme} note`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(block, "courses-btn-fg"), token(block, "courses-btn")), `${theme} button`).toBeGreaterThanOrEqual(4.5);
      for (const level of ["certificate", "operational", "management", "strategic"] as const) {
        expect(contrast(token(block, "courses-panel-ink"), token(block, `courses-panel-${level}`)), `${theme} ${level}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(token(block, `courses-code-${level}`), token(block, "courses-code")), `${theme} ${level} badge`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(token(block, `courses-code-${level}`), token(block, `courses-panel-${level}`)), `${theme} ${level} phone code`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("uses the site radius scale instead of pill or oversized corners", () => {
    expect(css).toContain("--radius: 0.5rem;");
    expect(css).toMatch(/\.exam-directory-panel \{[^}]*border-radius: var\(--radius\);/);
    expect(css).toMatch(/\.exam-directory-exam \{[^}]*border-radius: calc\(var\(--radius\) - 2px\);/);
    expect(css).toMatch(/\.exam-directory-code \{[^}]*border-radius: calc\(var\(--radius\) - 4px\);/);
    expect(css).toMatch(/\.exam-directory-all \{[^}]*border-radius: calc\(var\(--radius\) - 2px\);/);
    expect(css).not.toMatch(/\.exam-directory-all \{[^}]*border-radius: 999px;/);
    expect(css).not.toMatch(/\.exam-directory-panel \{[^}]*border-radius: 1\.(?:25|125)?rem;/);
  });

  it("uses richer panel colours anchored to the brand orange", () => {
    const light = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
    expect(light).toContain("--courses-panel-certificate: 20 90% 64%;");
    expect(light).toMatch(/--courses-panel-operational:\s*34 80%/);
    expect(light).toMatch(/--courses-panel-management:\s*152 44%/);
    expect(light).toMatch(/--courses-panel-strategic:\s*260 58%/);
    expect(css).toContain("--brand-orange: 20 98% 46%;");
  });
});
