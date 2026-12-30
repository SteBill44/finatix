import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TOKEN_PATTERN = /^[a-zA-Z0-9_-]{16,128}$/;

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return corsResponse(req);
  if (req.method !== "POST" && req.method !== "GET") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    let token = "";
    if (req.method === "GET") {
      token = new URL(req.url).searchParams.get("token") ?? "";
    } else {
      const contentType = req.headers.get("Content-Type") ?? "";
      if (contentType.includes("application/json")) {
        const body = (await req.json().catch(() => ({}))) as { token?: unknown };
        token = typeof body.token === "string" ? body.token : "";
      } else {
        const form = await req.formData().catch(() => null);
        const value = form?.get("token") ?? form?.get("List-Unsubscribe");
        token = typeof value === "string" ? value : "";
      }
    }

    token = token.trim();
    if (!TOKEN_PATTERN.test(token)) {
      return json({ success: false, error: "invalid_token" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data, error } = await supabase.rpc("unsubscribe_marketing_email", { p_token: token });
    if (error) {
      console.error("Unsubscribe failed:", error.name ?? "unknown");
      return json({ success: false, error: "unsubscribe_failed" }, 500);
    }

    const result = (data ?? {}) as { success?: boolean; already_unsubscribed?: boolean; error?: string };
    if (!result.success) {
      return json({ success: false, error: result.error ?? "invalid_token" }, 400);
    }

    return json({
      success: true,
      already_unsubscribed: result.already_unsubscribed === true,
    });
  } catch (error: unknown) {
    console.error("Unsubscribe error:", error instanceof Error ? error.name : "unknown");
    return json({ success: false, error: "unsubscribe_failed" }, 500);
  }
});
