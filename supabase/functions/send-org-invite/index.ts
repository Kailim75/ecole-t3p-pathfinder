import { createClient } from "https://esm.sh/@supabase/supabase-js@2.97.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Get auth user from JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    ).auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { org_id, email, role } = body;

    if (!org_id || !email || !role) {
      return new Response(JSON.stringify({ error: "org_id, email, role required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify caller is org admin
    const { data: isAdmin } = await supabase.rpc("is_org_admin", {
      _user_id: user.id, _org_id: org_id,
    });
    const { data: isSuperAdmin } = await supabase.rpc("has_role", {
      _user_id: user.id, _role: "super_admin",
    });

    if (!isAdmin && !isSuperAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Generate token and hash
    const token = crypto.randomUUID() + "-" + crypto.randomUUID();
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(token));
    const tokenHash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");

    // Create invite
    const { data: invite, error: inviteError } = await supabase.from("org_invites").insert({
      org_id,
      email: email.toLowerCase().trim(),
      role,
      token_hash: tokenHash,
      invited_by: user.id,
    }).select("id").single();

    if (inviteError) {
      const msg = inviteError.code === "23505"
        ? "Une invitation est déjà en cours pour cet email"
        : inviteError.message;
      return new Response(JSON.stringify({ error: msg }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get org info + branding
    const { data: org } = await supabase.from("organizations").select("name").eq("id", org_id).single();
    const { data: branding } = await supabase.from("org_branding").select("*").eq("org_id", org_id).maybeSingle();

    const orgName = org?.name || "Plateforme de formation";
    const brandColor = branding?.primary_color || "#6366f1";
    const logoUrl = branding?.logo_url;
    const fromName = branding?.email_from_name || orgName;
    const fromAddress = branding?.email_from_address || "";
    const replyTo = branding?.reply_to;

    // Build invite URL
    const baseUrl = Deno.env.get("BASE_URL") || "https://id-preview--3692732a-9a71-4799-8917-cc61e76a3d05.lovable.app";
    const inviteUrl = `${baseUrl}/invite/accept?token=${token}`;

    const roleLabels: Record<string, string> = {
      org_admin: "Administrateur",
      org_trainer: "Formateur",
      org_staff: "Staff",
      org_learner: "Apprenant",
    };

    // Send email via Resend
    if (resendApiKey) {
      const logo = logoUrl ? `<img src="${logoUrl}" alt="${orgName}" style="max-height:48px;margin-bottom:16px" />` : "";
      const html = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
          ${logo}
          <h2 style="color:#1a1a1a">Vous êtes invité(e) à rejoindre ${orgName}</h2>
          <p>Vous avez été invité(e) en tant que <strong>${roleLabels[role] || role}</strong>.</p>
          <p>Cliquez sur le bouton ci-dessous pour accepter l'invitation :</p>
          <a href="${inviteUrl}" style="display:inline-block;padding:12px 24px;background:${brandColor};color:white;text-decoration:none;border-radius:8px;margin-top:16px;font-weight:600">
            Accepter l'invitation
          </a>
          <p style="color:#666;font-size:12px;margin-top:24px">Ce lien expire dans 7 jours.</p>
          <p style="color:#999;font-size:11px">Envoyé par ${orgName}</p>
        </div>`;

      const fromEmail = fromAddress
        ? `${fromName} <${fromAddress}>`
        : `${fromName} <notifications@ecolet3p.fr>`;

      const resendBody: any = {
        from: fromEmail,
        to: [email.toLowerCase().trim()],
        subject: `Invitation à rejoindre ${orgName}`,
        html,
      };
      if (replyTo) resendBody.reply_to = replyTo;

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify(resendBody),
      });

      // Log event
      await supabase.from("app_events").insert({
        org_id,
        type: "invite_sent",
        level: "info",
        message: `Invitation envoyée à ${email} (${roleLabels[role] || role})`,
        metadata: { invite_id: invite.id, email, role },
      });
    }

    return new Response(JSON.stringify({ ok: true, invite_id: invite.id, token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
