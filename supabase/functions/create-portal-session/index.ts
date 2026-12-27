import { createClient } from "npm:@supabase/supabase-js@2";
import { getCorsHeaders } from "../_shared/cors.ts";
import { createStripeClient, getActiveStripeEnv } from "../_shared/stripe.ts";
import { isAllowedPortalReturnUrl } from "../_shared/returnUrl.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function createPortalSession(options: {
  authHeader: string | null;
  returnUrl?: string;
}) {
  const token = options.authHeader?.replace(/^Bearer\s+/i, "").trim();
  const { data: { user }, error: authError } = await supabase.auth.getUser(token ?? "");
  if (authError || !user) throw new Error("Unauthorized");

  const environment = getActiveStripeEnv();
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sub?.stripe_customer_id) throw new Error("No membership found");

  const stripe = createStripeClient(environment);
  const portal = await stripe.billingPortal.sessions.create({
    customer: sub.stripe_customer_id as string,
    ...(options.returnUrl && { return_url: options.returnUrl }),
  });
  return portal.url;
}

Deno.serve(async (req) => {
  const cors = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const returnUrl = typeof body?.returnUrl === "string" ? body.returnUrl : undefined;
    if (returnUrl && !isAllowedPortalReturnUrl(returnUrl)) {
      throw new Error("Return address not allowed");
    }
    const url = await createPortalSession({
      authHeader: req.headers.get("Authorization"),
      returnUrl,
    });
    return new Response(JSON.stringify({ url }), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("create-portal-session error:", error instanceof Error ? error.message : "unknown");
    const message = error instanceof Error ? error.message : "Could not open billing settings";
    const safe = message === "Unauthorized" || message === "No membership found" || message === "Return address not allowed"
      ? message
      : "Could not open billing settings";
    const status = message === "Unauthorized" ? 401 : 400;
    return new Response(
      JSON.stringify({ error: safe }),
      { status, headers: { ...cors, "Content-Type": "application/json" } },
    );
  }
});
