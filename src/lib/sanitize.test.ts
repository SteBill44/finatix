import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "./sanitize";

describe("sanitizeHtml", () => {
  it("keeps ordinary lesson markup", () => {
    expect(sanitizeHtml("<p>Debit <strong>cash</strong></p>")).toContain("<strong>cash</strong>");
  });

  it("strips script tags and event handlers", () => {
    const dirty = `<p onclick="alert(1)">Hi</p><script>alert(1)</script><img src="https://finatix.io/x.png" onerror="alert(1)">`;
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toMatch(/script|onclick|onerror/i);
  });

  it("drops javascript and data URLs", () => {
    const clean = sanitizeHtml(`<a href="javascript:alert(1)">x</a><img src="data:text/html,boom">`);
    expect(clean).not.toMatch(/javascript:|data:/i);
  });

  it("keeps https links and adds rel", () => {
    const clean = sanitizeHtml(`<a href="https://finatix.io/help">Help</a>`);
    expect(clean).toContain('href="https://finatix.io/help"');
    expect(clean).toContain("noopener");
  });
});
