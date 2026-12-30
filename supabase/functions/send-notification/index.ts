import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canSendEmailOfType } from "../_shared/marketingEmail.ts";

const NOTIFICATION_TYPES = ["enrollment", "completion", "progress_reminder", "badge_earned"] as const;
type NotificationType = (typeof NOTIFICATION_TYPES)[number];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Which saved preference switches each notification type off.
const PREFERENCE_COLUMN: Partial<Record<NotificationType, string>> = {
  enrollment: "enrollment_confirmation",
  completion: "course_completion",
  progress_reminder: "progress_reminders",
};

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return corsResponse(req);
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const supabaseAuth = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !user) return json({ error: "Unauthorized" }, 401);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return json({ error: "Invalid JSON body" }, 400);
    }
    const { type, userId } = (body ?? {}) as { type?: unknown; userId?: unknown };

    if (typeof type !== "string" || !NOTIFICATION_TYPES.includes(type as NotificationType)) {
      return json({ error: { type: [`Must be one of: ${NOTIFICATION_TYPES.join(", ")}`] } }, 400);
    }
    if (typeof userId !== "string" || !UUID_PATTERN.test(userId)) {
      return json({ error: { userId: ["Must be a valid user id"] } }, 400);
    }
    const notificationType = type as NotificationType;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Users can only notify themselves, unless they're an admin
    if (userId !== user.id) {
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (!isAdmin) return json({ error: "Forbidden" }, 403);
    }

    const { data: preferences } = await supabase
      .from("notification_preferences")
      .select("enrollment_confirmation, course_completion, progress_reminders")
      .eq("user_id", userId)
      .maybeSingle();

    const column = PREFERENCE_COLUMN[notificationType];
    if (preferences && column && (preferences as Record<string, unknown>)[column] === false) {
      return json({ success: true, delivered: false, status: "skipped", reason: "disabled_by_user_preference" });
    }

    // Marketing mail needs a recorded opt-in. Current types are transactional
    // or service messages, so this only bites if a promotional type is added.
    const { data: optedIn } = await supabase.rpc("can_send_marketing_email", { p_user_id: userId });
    if (!canSendEmailOfType(notificationType, optedIn === true)) {
      return json({ success: true, delivered: false, status: "skipped", reason: "marketing_consent_required" });
    }

    // No email provider is connected to this function, so nothing is sent.
    // Say so plainly instead of reporting success. Only the type is logged:
    // never names, ids or the notification's contents.
    console.log(`Notification not delivered (no email provider): type=${notificationType}`);
    return json({
      success: false,
      delivered: false,
      status: "not_delivered",
      reason: "email_delivery_not_configured",
    });
  } catch (error: unknown) {
    console.error("Notification error:", error instanceof Error ? error.name : "unknown");
    return json({ error: "Notification could not be processed" }, 500);
  }
});
