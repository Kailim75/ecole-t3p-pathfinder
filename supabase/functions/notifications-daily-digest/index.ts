import { createClient } from "https://esm.sh/@supabase/supabase-js@2.97.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const results: string[] = [];

    // 1) Exercise due reminders (J-2, J-0, J+1)
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const in2days = new Date(today);
    in2days.setDate(in2days.getDate() + 2);
    const in2Str = in2days.toISOString().split("T")[0];
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];

    // Get exercises with due dates
    const { data: exercises } = await supabase
      .from("exercises")
      .select("id, title, due_date")
      .not("due_date", "is", null);

    for (const ex of exercises ?? []) {
      const dueDate = ex.due_date;
      let dueLabel: string | null = null;
      let notifType = "exercise_due";

      if (dueDate === in2Str) dueLabel = "dans 2 jours";
      else if (dueDate === todayStr) dueLabel = "aujourd'hui";
      else if (dueDate === yesterdayStr) dueLabel = "en retard (hier)";

      if (!dueLabel) continue;

      // Get apprenants who haven't submitted
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "apprenant");
      const apprenantIds = (roles ?? []).map((r) => r.user_id);

      const { data: submitted } = await supabase
        .from("exercise_submissions")
        .select("user_id")
        .eq("exercise_id", ex.id);
      const submittedIds = new Set((submitted ?? []).map((s) => s.user_id));

      for (const uid of apprenantIds) {
        if (submittedIds.has(uid)) continue;

        // Create in-app notification
        await supabase.from("notifications").insert({
          user_id: uid,
          type: notifType,
          title: `Exercice à rendre ${dueLabel}`,
          message: `"${ex.title}" est à rendre ${dueLabel}.`,
          action_url: "/apprenant/exercices",
          status: "unread",
          read: false,
        });

        // Send email via edge function
        await supabase.functions.invoke("send-notification-email", {
          body: {
            user_id: uid,
            template_key: "exercise_due",
            variables: {
              exercise_title: ex.title,
              due_label: dueLabel,
              action_url: `${supabaseUrl.replace(".supabase.co", ".lovable.app")}/apprenant/exercices`,
            },
          },
        });

        results.push(`exercise_due: ${uid} - ${ex.title}`);
      }
    }

    // 2) Streak/revision reminders (no activity in 48h)
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "apprenant");

    for (const { user_id } of roles ?? []) {
      // Check last QCM attempt
      const { data: lastAttempt } = await supabase
        .from("qcm_attempts")
        .select("started_at")
        .eq("user_id", user_id)
        .order("started_at", { ascending: false })
        .limit(1);

      const lastActivity = lastAttempt?.[0]?.started_at;
      if (lastActivity && new Date(lastActivity) > twoDaysAgo) continue;

      // Check if already notified today
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user_id)
        .eq("type", "streak_reminder")
        .gte("created_at", todayStr);

      if ((count ?? 0) > 0) continue;

      const days = lastActivity
        ? Math.floor((today.getTime() - new Date(lastActivity).getTime()) / 86400000)
        : "quelques";

      await supabase.from("notifications").insert({
        user_id,
        type: "streak_reminder",
        title: "N'oubliez pas de réviser !",
        message: `Vous n'avez pas révisé depuis ${days} jour(s). Lancez un quiz rapide !`,
        action_url: "/apprenant/quiz",
        status: "unread",
        read: false,
      });

      results.push(`streak_reminder: ${user_id}`);
    }

    return new Response(JSON.stringify({ ok: true, processed: results.length, details: results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
