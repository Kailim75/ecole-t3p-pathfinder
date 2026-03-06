import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify the caller is an admin
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
    } = await userClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { user_id, org_id } = await req.json();
    if (!user_id || !org_id) {
      return new Response(
        JSON.stringify({ error: "user_id and org_id required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Prevent self-deletion
    if (user_id === caller.id) {
      return new Response(
        JSON.stringify({ error: "Cannot delete yourself" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Check caller is org_admin or super_admin
    const { data: callerRole } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .maybeSingle();

    const isSuperAdmin = callerRole?.role === "super_admin";

    if (!isSuperAdmin) {
      const { data: callerMember } = await adminClient
        .from("organization_members")
        .select("role")
        .eq("user_id", caller.id)
        .eq("org_id", org_id)
        .maybeSingle();

      if (
        !callerMember ||
        !["org_admin", "org_owner"].includes(callerMember.role)
      ) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Check target is not org_owner
    const { data: targetMember } = await adminClient
      .from("organization_members")
      .select("role")
      .eq("user_id", user_id)
      .eq("org_id", org_id)
      .maybeSingle();

    if (targetMember?.role === "org_owner") {
      return new Response(
        JSON.stringify({ error: "Cannot delete the organization owner" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Clean up org-scoped data first
    await adminClient
      .from("enrollments")
      .delete()
      .eq("user_id", user_id)
      .eq("org_id", org_id);

    await adminClient
      .from("user_training_context")
      .delete()
      .eq("user_id", user_id)
      .eq("org_id", org_id);

    await adminClient
      .from("organization_members")
      .delete()
      .eq("user_id", user_id)
      .eq("org_id", org_id);

    // Check if user is still in any other org
    const { data: otherOrgs } = await adminClient
      .from("organization_members")
      .select("id")
      .eq("user_id", user_id)
      .limit(1);

    // If no other orgs, delete the full account
    if (!otherOrgs || otherOrgs.length === 0) {
      // Clean remaining user data
      await adminClient.from("profiles").delete().eq("user_id", user_id);
      await adminClient.from("user_roles").delete().eq("user_id", user_id);
      await adminClient
        .from("user_org_context")
        .delete()
        .eq("user_id", user_id);
      await adminClient
        .from("notification_preferences")
        .delete()
        .eq("user_id", user_id);
      await adminClient
        .from("notifications")
        .delete()
        .eq("user_id", user_id);

      // Delete the auth user
      const { error: deleteError } =
        await adminClient.auth.admin.deleteUser(user_id);
      if (deleteError) {
        console.error("Failed to delete auth user:", deleteError.message);
        return new Response(
          JSON.stringify({ error: deleteError.message }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // Audit log
    await adminClient.from("org_audit_log").insert({
      org_id,
      actor_user_id: caller.id,
      action: "user_deleted",
      target_user_id: user_id,
      payload: {
        full_delete: !otherOrgs || otherOrgs.length === 0,
      },
    });

    return new Response(
      JSON.stringify({
        ok: true,
        full_delete: !otherOrgs || otherOrgs.length === 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("delete-user error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
