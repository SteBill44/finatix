import { beforeEach, describe, expect, it } from "vitest";
import {
  awaitingMfaCode,
  clearReturnToIfReached,
  peekReturnTo,
  rememberReturnTo,
  safeInternalPath,
} from "./returnTo";

const token = (claims: object) => `x.${btoa(JSON.stringify(claims))}.y`;

describe("safeInternalPath", () => {
  it("keeps the path, query string and hash of a page inside the site", () => {
    expect(safeInternalPath("/flashcards/abc?mode=review&card=3#notes")).toBe(
      "/flashcards/abc?mode=review&card=3#notes",
    );
  });

  it.each([
    "https://evil.example/dashboard",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "dashboard",
    "",
    "/auth",
    "/auth?mode=signup",
    "/complete-profile",
    `/${"a".repeat(2100)}`,
  ])("rejects %s", (value) => {
    expect(safeInternalPath(value)).toBeNull();
  });

  it("rejects anything that is not text", () => {
    expect(safeInternalPath(undefined)).toBeNull();
    expect(safeInternalPath({ pathname: "/dashboard" })).toBeNull();
  });
});

describe("remembered destination", () => {
  beforeEach(() => sessionStorage.clear());

  it("returns the remembered page with its query string and hash", () => {
    rememberReturnTo("/quiz/42?attempt=2#q7");
    expect(peekReturnTo()).toBe("/quiz/42?attempt=2#q7");
  });

  it("never remembers a destination on another site", () => {
    rememberReturnTo("//evil.example/steal");
    expect(peekReturnTo()).toBeNull();
  });

  it("ignores a stored value that was tampered with", () => {
    sessionStorage.setItem("finatix_return_to", JSON.stringify({ path: "https://evil.example", savedAt: Date.now() }));
    expect(peekReturnTo()).toBeNull();
  });

  it("forgets a destination older than thirty minutes", () => {
    sessionStorage.setItem(
      "finatix_return_to",
      JSON.stringify({ path: "/dashboard", savedAt: Date.now() - 31 * 60 * 1000 }),
    );
    expect(peekReturnTo()).toBeNull();
  });

  it("is cleared only once the user reaches that exact page", () => {
    rememberReturnTo("/account?tab=billing");
    clearReturnToIfReached("/account");
    expect(peekReturnTo()).toBe("/account?tab=billing");
    clearReturnToIfReached("/account?tab=billing");
    expect(peekReturnTo()).toBeNull();
  });
});

describe("awaitingMfaCode", () => {
  const totp = [{ factor_type: "totp", status: "verified" }];

  it("is true after the password step when an authenticator is set up", () => {
    expect(awaitingMfaCode({ access_token: token({ aal: "aal1" }), user: { factors: totp } })).toBe(true);
  });

  it("is false once the authenticator code has been accepted", () => {
    expect(awaitingMfaCode({ access_token: token({ aal: "aal2" }), user: { factors: totp } })).toBe(false);
  });

  it("is false for accounts without an authenticator", () => {
    expect(awaitingMfaCode({ access_token: token({ aal: "aal1" }), user: { factors: [] } })).toBe(false);
    expect(awaitingMfaCode({ access_token: token({ aal: "aal1" }), user: { factors: [{ factor_type: "totp", status: "unverified" }] } })).toBe(false);
  });
});
