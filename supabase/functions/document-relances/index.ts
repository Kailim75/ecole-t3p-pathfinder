import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const supabase = createClient(supabaseUrl, serviceKey);

    const now = new Date();
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();

    // Relance 1: sent but not viewed after 2 days
    const { data: unviewed } = await supabase
      .from("documents")
      .select("id, user_id, template_id, sent_at")
      .eq("status", "sent")
      .lt("sent_at", twoDaysAgo);

    let relanceSent = 0;
    let relanceViewed = 0;

    for (const doc of unviewed ?? []) {
      // Check if already relanced recently
      const { data: recentNotifs } = await supabase
        .from("notifications")
        .select("id")
        .eq("user_id", doc.user_id)
        .eq("type", "document_relance")
        .gte("created_at", twoDaysAgo);

      if ((recentNotifs?.length ?? 0) > 0) continue;

      // Check user prefs
      const { data: prefs } = await supabase
        .from("notification_preferences")
        .select("inapp_enabled, types_disabled")
        .eq("user_id", doc.user_id)
        .maybeSingle();

      if (prefs?.types_disabled?.includes("document_relance")) continue;

      await supabase.from("notifications").insert({
        user_id: doc.user_id,
        type: "document_relance",
        title: "Document en attente",
        message: "Vous avez un document à consulter. Rendez-vous dans « Mes documents ».",
        action_url: "/apprenant/documents",
        status: "unread",
        read: false,
      });

      await supabase.from("document_audit_log").insert({
        document_id: doc.id,
        actor_id: doc.user_id,
        action: "DOC_RELANCE_SENT",
        metadata: { reason: "unviewed_after_2_days" },
      });

      relanceSent++;
    }

    // Relance 2: viewed but not signed after 3 days (if sign requests exist)
    const { data: unsignedDocs } = await supabase
      .from("documents")
      .select("id, user_id")
      .eq("status", "viewed")
      .lt("viewed_at", threeDaysAgo);

    for (const doc of unsignedDocs ?? []) {
      const { data: signReqs } = await supabase
        .from("document_sign_requests")
        .select("id")
        .eq("document_id", doc.id)
        .eq("status", "pending");

      if (!signReqs?.length) continue;

      const { data: recentNotifs } = await supabase
        .from("notifications")
        .select("id")
        .eq("user_id", doc.user_id)
        .eq("type", "document_sign_relance")
        .gte("created_at", threeDaysAgo);

      if ((recentNotifs?.length ?? 0) > 0) continue;

      await supabase.from("notifications").insert({
        user_id: doc.user_id,
        type: "document_sign_relance",
        title: "Document à signer",
        message: "Vous avez un document en attente de signature.",
        action_url: "/apprenant/documents",
        status: "unread",
        read: false,
      });

      relanceViewed++;
    }

    return new Response(JSON.stringify({
      ok: true,
      relance_unviewed: relanceSent,
      relance_unsigned: relanceViewed,
      timestamp: now.toISOString(),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (error) {
    return new Response(JSON.stringify({ ok: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
