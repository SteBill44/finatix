import { getCorsHeaders, corsResponse } from "../_shared/cors.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";



serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return corsResponse(req);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header");
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    // Certificates are issued with elevated privileges only after
    // completion has been re-verified server-side.
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const { courseId } = await req.json();
    if (!courseId || typeof courseId !== "string") {
      throw new Error("Course ID is required");
    }

    // Check if user has completed the course
    const { data: enrollment, error: enrollmentError } = await supabase
      .from("enrollments")
      .select("*, courses(*)")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .single();

    if (enrollmentError || !enrollment) {
      throw new Error("Enrollment not found");
    }

    if (!enrollment.completed_at) {
      throw new Error("Course not completed yet");
    }

    // Re-verify completion against lesson progress — never trust the stored flag alone.
    const [{ data: lessons }, { data: progress }] = await Promise.all([
      supabase.from("lessons").select("id").eq("course_id", courseId),
      supabase
        .from("lesson_progress")
        .select("lesson_id")
        .eq("user_id", user.id)
        .eq("completed", true),
    ]);

    const lessonIds = (lessons ?? []).map((l: { id: string }) => l.id);
    const completedIds = new Set((progress ?? []).map((p: { lesson_id: string }) => p.lesson_id));
    const allComplete = lessonIds.length > 0 && lessonIds.every((id: string) => completedIds.has(id));

    if (!allComplete) {
      throw new Error("Course not completed yet");
    }

    // Check if certificate already exists
    const { data: existingCert } = await supabase
      .from("certificates")
      .select("*")
      .eq("user_id", user.id)
      .eq("course_id", courseId)
      .single();

    if (existingCert) {
      return new Response(JSON.stringify({ certificate: existingCert }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, first_name, last_name")
      .eq("user_id", user.id)
      .single();

    const userName = profile?.full_name || 
      `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim() || 
      "Student";

    // Generate certificate number
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomBytes = new Uint8Array(6);
    crypto.getRandomValues(randomBytes);
    const random = Array.from(randomBytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const certificateNumber = `CIMA-${timestamp}-${random}`;

    // Create certificate record
    const { data: certificate, error: certError } = await supabase
      .from("certificates")
      .insert({
        user_id: user.id,
        course_id: courseId,
        certificate_number: certificateNumber,
        issued_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (certError) {
      console.error("Certificate creation error:", certError);
      throw new Error("Failed to create certificate");
    }

    console.log("Certificate generated");

    return new Response(
      JSON.stringify({ 
        certificate,
        userName,
        courseName: enrollment.courses?.title || "Course",
        completedAt: enrollment.completed_at
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const safeMessages = new Set([
      "No authorization header",
      "Unauthorized",
      "Course ID is required",
      "Enrollment not found",
      "Course not completed yet",
      "Failed to create certificate",
    ]);
    console.error("Error generating certificate:", error instanceof Error ? error.name : "unknown");
    return new Response(
      JSON.stringify({ error: safeMessages.has(errorMessage) ? errorMessage : "Could not generate certificate" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
