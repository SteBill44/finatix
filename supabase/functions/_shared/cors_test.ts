import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { getCorsHeaders } from "./cors.ts";
import { isAllowedAppOrigin } from "./origins.ts";

const allowFor = (origin?: string) =>
  getCorsHeaders(
    new Request("https://example.test/fn", { headers: origin ? { Origin: origin } : {} }),
  )["Access-Control-Allow-Origin"];

Deno.test("the site, published, preview and local origins are allowed", () => {
  for (const origin of [
    "https://finatix.io",
    "https://www.finatix.io",
    "https://finatix.lovable.app",
    "https://id-preview--5702bce9-cae6-49fe-a331-a24217d805f0.lovable.app",
    "https://id-preview-2--5702bce9-cae6-49fe-a331-a24217d805f0.lovable.app",
    "https://5702bce9-cae6-49fe-a331-a24217d805f0.lovableproject.com",
    "http://localhost:8080",
    "http://localhost",
    "http://127.0.0.1:5173",
  ]) {
    assertEquals(allowFor(origin), origin);
  }
});

Deno.test("other origins are never echoed back", () => {
  for (const origin of [
    "https://evil.example",
    "http://localhost.evil.example",
    "http://localhost:8080.evil.example",
    "http://127.0.0.1.evil.example",
    "https://finatix.io.evil.example",
    "https://id-preview--00000000-0000-0000-0000-000000000000.lovable.app",
    "http://finatix.io",
    "null",
  ]) {
    assertEquals(isAllowedAppOrigin(origin), false);
    assertEquals(allowFor(origin), "https://finatix.io");
  }
});

Deno.test("a request without an Origin gets no wildcard", () => {
  assertEquals(allowFor(), "https://finatix.io");
});
