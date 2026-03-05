import { createClient } from "https://esm.sh/@supabase/supabase-js@2.97.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Email templates
const templates: Record<string, { subject: (v: Record<string, string>) => string; html: (v: Record<string, string>) => string }> = {
  correction_posted: {
    subject: (v) => `Correction disponible : ${v.exercise_title ?? "votre exercice"}`,
    html: (v) => `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
        <h2 style="color:#1a1a1a">Bonjour ${v.first_name ?? ""},</h2>
        <p>Votre exercice <strong>${v.exercise_title ?? ""}</strong> a été corrigé.</p>
        ${v.grade ? `<p>Note : <strong>${v.grade}/20</strong></p>` : ""}
        ${v.feedback ? `<p>Commentaire : ${v.feedback}</p>` : ""}
        <a href="${v.action_url ?? "#"}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;margin-top:10px">Voir la correction</a>
        <p style="color:#666;font-size:12px;margin-top:20px">— Ecole T3P</p>
      </div>`,
  },
  exercise_due: {
    subject: (v) => `Rappel : exercice "${v.exercise_title}" à rendre ${v.due_label ?? "bientôt"}`,
    html: (v) => `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
        <h2 style="color:#1a1a1a">Bonjour ${v.first_name ?? ""},</h2>
        <p>L'exercice <strong>${v.exercise_title ?? ""}</strong> est à rendre ${v.due_label ?? "bientôt"}.</p>
        <a href="${v.action_url ?? "#"}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;margin-top:10px">Soumettre</a>
        <p style="color:#666;font-size:12px;margin-top:20px">— Ecole T3P</p>
      </div>`,
  },
  streak_reminder: {
    subject: () => "N'oubliez pas de réviser aujourd'hui !",
    html: (v) => `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
        <h2 style="color:#1a1a1a">Bonjour ${v.first_name ?? ""},</h2>
        <p>Vous n'avez pas révisé depuis ${v.days ?? "un moment"}. Un petit quiz rapide ?</p>
        <a href="${v.action_url ?? "#"}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;margin-top:10px">Lancer un quiz</a>
        <p style="color:#666;font-size:12px;margin-top:20px">— Ecole T3P</p>
      </div>`,
  },
  daily_digest: {
    subject: () => "Votre résumé quotidien T3P",
    html: (v) => `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
        <h2 style="color:#1a1a1a">Bonjour ${v.first_name ?? ""},</h2>
        <p>Voici votre résumé :</p>
        <ul>${v.items ?? "<li>Aucune nouveauté</li>"}</ul>
        <a href="${v.action_url ?? "#"}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:6px;margin-top:10px">Accéder à la plateforme</a>
        <p style="color:#666;font-size:12px;margin-top:20px">— Ecole T3P</p>
      </div>`,
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const dryRun = Deno.env.get("NOTIF_DRY_RUN") === "true";

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const { user_id, template_key, variables, notification_id } = body;

    if (!user_id || !template_key) {
      return new Response(JSON.stringify({ error: "user_id and template_key required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check user preferences
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user_id)
      .maybeSingle();

    const emailEnabled = prefs?.email_enabled ?? true;
    const digestMode = prefs?.digest_mode ?? "daily";
    const typesDisabled = (prefs?.types_disabled as string[]) ?? [];

    // Skip if email disabled or type disabled
    if (!emailEnabled || digestMode === "off" || typesDisabled.includes(template_key)) {
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject: "N/A",
        status: "skipped",
        error: "User preferences: email disabled or type disabled",
      });
      return new Response(JSON.stringify({ status: "skipped", reason: "preferences" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check quiet hours
    if (prefs?.quiet_hours_start != null && prefs?.quiet_hours_end != null) {
      const now = new Date();
      const hour = now.getUTCHours() + 1; // rough CET
      const start = prefs.quiet_hours_start;
      const end = prefs.quiet_hours_end;
      const inQuiet = start < end ? (hour >= start && hour < end) : (hour >= start || hour < end);
      if (inQuiet) {
        await supabase.from("email_notifications_log").insert({
          user_id,
          notification_id,
          template_key,
          subject: "N/A",
          status: "skipped",
          error: "Quiet hours",
        });
        return new Response(JSON.stringify({ status: "skipped", reason: "quiet_hours" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Anti-spam: max 3 emails per user per day
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const { count: todayCount } = await supabase
      .from("email_notifications_log")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user_id)
      .eq("status", "sent")
      .gte("created_at", today.toISOString());

    if ((todayCount ?? 0) >= 3) {
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject: "N/A",
        status: "skipped",
        error: "Daily email limit reached (3/day)",
      });
      return new Response(JSON.stringify({ status: "skipped", reason: "rate_limit" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get user email
    const { data: userData } = await supabase.auth.admin.getUserById(user_id);
    const email = userData?.user?.email;
    if (!email) {
      return new Response(JSON.stringify({ error: "User email not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build email from template
    const template = templates[template_key] ?? templates.daily_digest;
    const vars = variables ?? {};
    const subject = template.subject(vars);
    const html = template.html(vars);

    if (dryRun) {
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject,
        status: "skipped",
        error: "dry-run mode",
      });
      return new Response(JSON.stringify({ status: "skipped", reason: "dry_run" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!resendApiKey) {
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject,
        status: "failed",
        error: "RESEND_API_KEY not configured",
      });
      return new Response(JSON.stringify({ status: "failed", error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Send via Resend
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "Ecole T3P <notifications@ecolet3p.fr>",
        to: [email],
        subject,
        html,
      }),
    });

    const resendData = await resendResponse.json();

    if (resendResponse.ok) {
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject,
        status: "sent",
        provider_message_id: resendData.id,
      });
      return new Response(JSON.stringify({ status: "sent", id: resendData.id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } else {
      const errorMsg = resendData.message ?? JSON.stringify(resendData);
      await supabase.from("email_notifications_log").insert({
        user_id,
        notification_id,
        template_key,
        subject,
        status: "failed",
        error: errorMsg,
      });
      return new Response(JSON.stringify({ status: "failed", error: errorMsg }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
