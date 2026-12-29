import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { isPrivatePath } from "@/lib/privatePaths";
import { shouldRefuseFrame } from "@/lib/frameGuard";
import { PAPERS } from "@/lib/papers";
// Plain JS module shared with the build script
import { ROUTES, ROUTE_META, applyRouteHead, paperDescription } from "../../scripts/seo-routes.mjs";

const read = (file: string) => fs.readFileSync(path.resolve(process.cwd(), file), "utf8");

describe("private pages are never indexable", () => {
  it.each([
    "/dashboard", "/account", "/admin", "/checkout", "/checkout/pay", "/checkout/return", "/auth",
    "/courses/ba1-business-economics/lesson/abc", "/quiz/1", "/exam/1", "/mock-exam/1",
    "/practice/ba1", "/flashcards/x", "/dashboard/", "/unsubscribe",
  ])("%s is private", (p) => expect(isPrivatePath(p)).toBe(true));

  it.each(["/", "/courses", "/courses/ba1-business-economics", "/papers/ba1", "/pricing", "/authors", "/examples"])(
    "%s is public",
    (p) => expect(isPrivatePath(p)).toBe(false),
  );

  it("covers every path robots.txt disallows", () => {
    const disallowed = [...read("public/robots.txt").matchAll(/^Disallow:\s*(\S+)/gm)].map((m) => m[1]);
    expect(disallowed.length).toBeGreaterThan(10);
    for (const rule of disallowed) {
      const sample = rule.replace("/*/lesson/", "/courses/x/lesson/y");
      expect(isPrivatePath(sample), rule).toBe(true);
    }
  });
});

describe("public route list", () => {
  it("matches the sitemap exactly", () => {
    const sitemap = [...read("public/sitemap.xml").matchAll(/<loc>https:\/\/finatix\.io([^<]*)<\/loc>/g)]
      .map((m) => m[1] || "/")
      .sort();
    expect([...ROUTES].sort()).toEqual(sitemap);
  });

  it("lists no private or retired page", () => {
    for (const route of ROUTES) {
      expect(isPrivatePath(route), route).toBe(false);
      expect(route.startsWith("/start"), route).toBe(false);
    }
  });

  it("has a course page and a distinct exam overview page for all sixteen exams", () => {
    for (const paper of PAPERS) {
      const course = ROUTE_META.find((r) => r.path === `/courses/${paper.courseSlug}`);
      const overview = ROUTE_META.find((r) => r.path === `/papers/${paper.slugCode}`);
      expect(course, paper.code).toBeTruthy();
      expect(overview?.title).toBe(`${course?.title}: exam overview`);
      expect(overview?.title).not.toBe(course?.title);
      expect(overview?.description).toBe(paperDescription(paper.code, paper.focus));
    }
  });

  it("gives every route a unique title", () => {
    const titles = ROUTE_META.map((r) => r.title ?? "home");
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("writes route-specific head tags into the app shell", () => {
    const route = ROUTE_META.find((r) => r.path === "/papers/p3");
    const { html, missing } = applyRouteHead(read("index.html"), route!);
    expect(missing).toEqual([]);
    expect(html).toContain("<title>P3 – Risk Management: exam overview | Finatix</title>");
    expect(html).toContain('<link rel="canonical" href="https://finatix.io/papers/p3"');
    expect(html).toContain('<meta property="og:url" content="https://finatix.io/papers/p3"');
    expect(html).toContain('<meta property="og:title" content="P3 – Risk Management: exam overview | Finatix"');
    expect(html).not.toContain("<title>Finatix | CIMA Training");
  });

  it("uses full course addresses in llms.txt and no retired links", () => {
    const llms = read("public/llms.txt");
    for (const paper of PAPERS) expect(llms).toContain(`https://finatix.io/courses/${paper.courseSlug})`);
    expect(llms).not.toMatch(/\/start\b/);
  });
});

describe("hosting security headers", () => {
  it("ships a Cloudflare/Lovable _headers policy for CSP, framing and permissions", () => {
    const headers = read("public/_headers");
    expect(headers).toContain("Content-Security-Policy:");
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).toContain("object-src 'none'");
    expect(headers).toContain("base-uri 'self'");
    expect(headers).toContain("X-Frame-Options: DENY");
    expect(headers).toContain("Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self)");
    expect(headers).toContain("https://itsbzlmixdigsbzuzpbi.supabase.co");
    expect(headers).toContain("wss://itsbzlmixdigsbzuzpbi.supabase.co");
    expect(headers).toContain("https://js.stripe.com");
    expect(headers).toContain("https://fonts.googleapis.com");
    expect(headers).toContain("https://fonts.gstatic.com");
    expect(headers).toContain("sha256-q1+DaXsZUnEJs3jpN9ZoWp6ypK1xBwXiRxG+C31xOUA=");
  });

  it("keeps the document CSP aligned with the hosted header policy", () => {
    const html = read("index.html");
    expect(html).toContain("object-src 'none'");
    expect(html).toContain("base-uri 'self'");
    expect(html).toContain("https://itsbzlmixdigsbzuzpbi.supabase.co");
    expect(html).toContain("https://fonts.gstatic.com");
    expect(html).toContain("blob:");
    expect(html).toContain("sha256-q1+DaXsZUnEJs3jpN9ZoWp6ypK1xBwXiRxG+C31xOUA=");
  });
});

describe("frame guard", () => {
  it("refuses another site's frame on the live site only", () => {
    expect(shouldRefuseFrame("finatix.io", true)).toBe(true);
    expect(shouldRefuseFrame("www.finatix.io", true)).toBe(true);
    expect(shouldRefuseFrame("finatix.io", false)).toBe(false);
    expect(shouldRefuseFrame("id-preview--5702bce9-cae6-49fe-a331-a24217d805f0.lovable.app", true)).toBe(false);
    expect(shouldRefuseFrame("localhost", true)).toBe(false);
  });
});
