import { DEFAULT_APP_ORIGIN, isAllowedAppOrigin } from "./origins.ts";

/**
 * Shared CORS helper for all edge functions.
 *
 * The request Origin is echoed back only when it is one of the app's own
 * origins (see origins.ts), SITE_URL, or an entry in the optional
 * ALLOWED_ORIGINS env var (comma-separated). Any other origin receives the
 * main site's origin, so a browser on that origin cannot read the response.
 */
export function getCorsHeaders(req: Request): Record<string, string> {
  const requestOrigin = req.headers.get("Origin") || "";

  const siteUrl = Deno.env.get("SITE_URL") || "";
  const extraOrigins = (Deno.env.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const configured = new Set<string>([siteUrl, ...extraOrigins].filter(Boolean));

  const isAllowed = isAllowedAppOrigin(requestOrigin) || configured.has(requestOrigin);
  const allowedOrigin = isAllowed ? requestOrigin : DEFAULT_APP_ORIGIN;

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Vary": "Origin",
  };
}

export function corsResponse(req: Request, status = 204): Response {
  return new Response(null, { status, headers: getCorsHeaders(req) });
}
