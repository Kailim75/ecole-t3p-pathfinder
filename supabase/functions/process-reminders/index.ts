import { createClient } from "https://esm.sh/@supabase/supabase-js@2.97.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Fréquences de relance (en jours)
const REMINDER_SCHEDULES = {
  doc_missing: [2, 5, 7, 14], // J+2, J+5, J+7, puis hebdo
  doc_rejected: [1, 3, 7, 14], // J+1, J+3, J+7, puis hebdo
  module_abandoned: [3, 7, 14], // J+3, J+7, J+14
  learner_inactive: [7, 14, 30], // J+7, J+14, J+30
  admin_docs_pending: [1, 2, 3], // quotidien puis tous les 2-3 jours
  admin_blocked_learners: [1, 3, 7], // quotidien puis bi-hebdo
};

// Messages templates
const MESSAGES = {
  doc_missing: {
    title: "Document manquant",
    message: (label: string) => `Votre ${label || "document"} est toujours manquant. Déposez-le pour poursuivre votre parcours.`,
  },
  doc_rejected: {
    title: "Document à renvoyer",
    message: (label: string, reason?: string) => 
      `Votre ${label || "document"} a été rejeté${reason ? ` : ${reason}` : ""}. Merci de le renvoyer.`,
  },
  module_abandoned: {
    title: "Reprenez votre module",
    message: (title: string) => `Reprenez votre module "${title}" pour continuer votre progression.`,
  },
  learner_inactive: {
    title: "Votre parcours vous attend",
    message: () => "Votre parcours est en pause. Reprenez votre formation depuis votre espace apprenant.",
  },
  admin_docs_pending: {
    title: "Documents à traiter",
    message: (count: number) => `${count} document(s) soumis en attente de validation.`,
  },
  admin_blocked_learners: {
    title: "Apprenants bloqués",
    message: (count: number) => `${count} apprenant(s) bloqué(s) par des documents non validés.`,
  },
};

function getNextSendAt(reminderType: string, sendCount: number): Date | null {
  const schedule = REMINDER_SCHEDULES[reminderType as keyof typeof REMINDER_SCHEDULES];
  if (!schedule || sendCount >= schedule.length) return null;
  
  const daysUntilNext = schedule[sendCount] || schedule[schedule.length - 1];
  const next = new Date();
  next.setDate(next.getDate() + daysUntilNext);
  return next;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);
    
    const stats = {
      detected: { learner: 0, admin: 0 },
      sent: { learner: 0, admin: 0 },
      resolved: 0,
      skipped: 0,
    };

    // 1. Auto-resolve reminders where situation is fixed
    const { data: activeReminders } = await supabase
      .from("reminders")
      .select("*")
      .in("status", ["pending", "sent"]);

    for (const reminder of activeReminders ?? []) {
      let shouldResolve = false;

      if (reminder.reminder_type === "doc_missing" || reminder.reminder_type === "doc_rejected") {
        // Check if checklist item is now validated
        const { data: item } = await supabase
          .from("learner_doc_checklist")
          .select("status")
          .eq("id", reminder.checklist_item_id)
          .maybeSingle();
        
        if (item?.status === "validated") shouldResolve = true;
      } else if (reminder.reminder_type === "module_abandoned") {
        // Check if module has recent progress
        const { data: progress } = await supabase
          .from("module_progress")
          .select("updated_at, status")
          .eq("enrollment_id", reminder.enrollment_id)
          .eq("module_id", reminder.module_id)
          .maybeSingle();
        
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        if (progress?.status === "completed" || (progress?.updated_at && new Date(progress.updated_at) > threeDaysAgo)) {
          shouldResolve = true;
        }
      } else if (reminder.reminder_type === "learner_inactive") {
        // Check for any recent activity
        const { data: recentProgress } = await supabase
          .from("lesson_progress")
          .select("updated_at")
          .eq("enrollment_id", reminder.enrollment_id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        if (recentProgress?.updated_at && new Date(recentProgress.updated_at) > sevenDaysAgo) {
          shouldResolve = true;
        }
      }

      if (shouldResolve) {
        await supabase
          .from("reminders")
          .update({ status: "resolved", resolved_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("id", reminder.id);
        stats.resolved++;
      }
    }

    // 2. Detect new cases per org
    const { data: orgs } = await supabase.from("organizations").select("id").eq("status", "active");

    for (const org of orgs ?? []) {
      const orgId = org.id;

      // === LEARNER REMINDERS ===
      
      // 2a. Doc missing (pending checklist items with blocking requirements)
      const { data: missingDocs } = await supabase
        .from("learner_doc_checklist")
        .select(`
          id, enrollment_id, requirement_id, status, updated_at,
          enrollment:enrollments!inner(user_id, status, org_id),
          requirement:formation_doc_requirements!inner(label, is_blocking)
        `)
        .eq("org_id", orgId)
        .eq("status", "pending")
        .eq("enrollment.status", "active");

      for (const doc of missingDocs ?? []) {
        if (!(doc.requirement as any)?.is_blocking) continue;
        
        const twoDaysAgo = new Date();
        twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
        if (new Date(doc.updated_at) > twoDaysAgo) continue; // Too recent
        
        const userId = (doc.enrollment as any)?.user_id;
        if (!userId) continue;

        // Check if reminder already exists
        const { data: existing } = await supabase
          .from("reminders")
          .select("id, send_count, last_sent_at, next_send_at")
          .eq("org_id", orgId)
          .eq("reminder_type", "doc_missing")
          .eq("target_user_id", userId)
          .eq("checklist_item_id", doc.id)
          .in("status", ["pending", "sent"])
          .maybeSingle();

        if (existing) {
          // Check if time to send again
          if (existing.next_send_at && new Date(existing.next_send_at) > new Date()) {
            stats.skipped++;
            continue;
          }
        }

        stats.detected.learner++;
        
        // Upsert reminder
        const nextSend = getNextSendAt("doc_missing", existing?.send_count ?? 0);
        await supabase.from("reminders").upsert({
          id: existing?.id,
          org_id: orgId,
          reminder_type: "doc_missing",
          target_type: "learner",
          target_user_id: userId,
          enrollment_id: doc.enrollment_id,
          checklist_item_id: doc.id,
          status: "sent",
          send_count: (existing?.send_count ?? 0) + 1,
          last_sent_at: new Date().toISOString(),
          next_send_at: nextSend?.toISOString() ?? null,
          payload: { label: (doc.requirement as any)?.label },
        }, { onConflict: "id" });

        // Send notification
        await supabase.from("notifications").insert({
          user_id: userId,
          type: "document_relance",
          title: MESSAGES.doc_missing.title,
          message: MESSAGES.doc_missing.message((doc.requirement as any)?.label),
          action_url: "/apprenant/documents",
          status: "unread",
          read: false,
        });

        stats.sent.learner++;
      }

      // 2b. Doc rejected
      const { data: rejectedDocs } = await supabase
        .from("learner_doc_checklist")
        .select(`
          id, enrollment_id, requirement_id, status, rejection_reason, updated_at,
          enrollment:enrollments!inner(user_id, status, org_id),
          requirement:formation_doc_requirements!inner(label)
        `)
        .eq("org_id", orgId)
        .eq("status", "rejected")
        .eq("enrollment.status", "active");

      for (const doc of rejectedDocs ?? []) {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        if (new Date(doc.updated_at) > oneDayAgo) continue;

        const userId = (doc.enrollment as any)?.user_id;
        if (!userId) continue;

        const { data: existing } = await supabase
          .from("reminders")
          .select("id, send_count, next_send_at")
          .eq("org_id", orgId)
          .eq("reminder_type", "doc_rejected")
          .eq("target_user_id", userId)
          .eq("checklist_item_id", doc.id)
          .in("status", ["pending", "sent"])
          .maybeSingle();

        if (existing?.next_send_at && new Date(existing.next_send_at) > new Date()) {
          stats.skipped++;
          continue;
        }

        stats.detected.learner++;
        
        const nextSend = getNextSendAt("doc_rejected", existing?.send_count ?? 0);
        await supabase.from("reminders").upsert({
          id: existing?.id,
          org_id: orgId,
          reminder_type: "doc_rejected",
          target_type: "learner",
          target_user_id: userId,
          enrollment_id: doc.enrollment_id,
          checklist_item_id: doc.id,
          status: "sent",
          send_count: (existing?.send_count ?? 0) + 1,
          last_sent_at: new Date().toISOString(),
          next_send_at: nextSend?.toISOString() ?? null,
          payload: { label: (doc.requirement as any)?.label, reason: doc.rejection_reason },
        }, { onConflict: "id" });

        await supabase.from("notifications").insert({
          user_id: userId,
          type: "document_relance",
          title: MESSAGES.doc_rejected.title,
          message: MESSAGES.doc_rejected.message((doc.requirement as any)?.label, doc.rejection_reason),
          action_url: "/apprenant/documents",
          status: "unread",
          read: false,
        });

        stats.sent.learner++;
      }

      // 2c. Module abandoned (started but no progress in 3+ days)
      const { data: stalledModules } = await supabase
        .from("module_progress")
        .select(`
          id, enrollment_id, module_id, status, updated_at,
          enrollment:enrollments!inner(user_id, status, org_id),
          module:modules!inner(title)
        `)
        .eq("enrollment.org_id", orgId)
        .eq("enrollment.status", "active")
        .eq("status", "in_progress");

      for (const mp of stalledModules ?? []) {
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        if (new Date(mp.updated_at) > threeDaysAgo) continue;

        const userId = (mp.enrollment as any)?.user_id;
        if (!userId) continue;

        const { data: existing } = await supabase
          .from("reminders")
          .select("id, send_count, next_send_at")
          .eq("org_id", orgId)
          .eq("reminder_type", "module_abandoned")
          .eq("target_user_id", userId)
          .eq("module_id", mp.module_id)
          .in("status", ["pending", "sent"])
          .maybeSingle();

        if (existing?.next_send_at && new Date(existing.next_send_at) > new Date()) {
          stats.skipped++;
          continue;
        }

        stats.detected.learner++;

        const nextSend = getNextSendAt("module_abandoned", existing?.send_count ?? 0);
        await supabase.from("reminders").upsert({
          id: existing?.id,
          org_id: orgId,
          reminder_type: "module_abandoned",
          target_type: "learner",
          target_user_id: userId,
          enrollment_id: mp.enrollment_id,
          module_id: mp.module_id,
          status: "sent",
          send_count: (existing?.send_count ?? 0) + 1,
          last_sent_at: new Date().toISOString(),
          next_send_at: nextSend?.toISOString() ?? null,
          payload: { module_title: (mp.module as any)?.title },
        }, { onConflict: "id" });

        await supabase.from("notifications").insert({
          user_id: userId,
          type: "reminder_module",
          title: MESSAGES.module_abandoned.title,
          message: MESSAGES.module_abandoned.message((mp.module as any)?.title),
          action_url: "/apprenant/modules",
          status: "unread",
          read: false,
        });

        stats.sent.learner++;
      }

      // 2d. Learner inactive (no activity in 7+ days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: activeEnrollments } = await supabase
        .from("enrollments")
        .select("id, user_id")
        .eq("org_id", orgId)
        .eq("status", "active");

      for (const enrollment of activeEnrollments ?? []) {
        // Check last activity
        const { data: lastActivity } = await supabase
          .from("lesson_progress")
          .select("updated_at")
          .eq("enrollment_id", enrollment.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastActivity?.updated_at && new Date(lastActivity.updated_at) > sevenDaysAgo) continue;

        const { data: existing } = await supabase
          .from("reminders")
          .select("id, send_count, next_send_at")
          .eq("org_id", orgId)
          .eq("reminder_type", "learner_inactive")
          .eq("target_user_id", enrollment.user_id)
          .eq("enrollment_id", enrollment.id)
          .in("status", ["pending", "sent"])
          .maybeSingle();

        if (existing?.next_send_at && new Date(existing.next_send_at) > new Date()) {
          stats.skipped++;
          continue;
        }

        // Limit inactive reminders to max 3
        if ((existing?.send_count ?? 0) >= 3) {
          stats.skipped++;
          continue;
        }

        stats.detected.learner++;

        const nextSend = getNextSendAt("learner_inactive", existing?.send_count ?? 0);
        await supabase.from("reminders").upsert({
          id: existing?.id,
          org_id: orgId,
          reminder_type: "learner_inactive",
          target_type: "learner",
          target_user_id: enrollment.user_id,
          enrollment_id: enrollment.id,
          status: "sent",
          send_count: (existing?.send_count ?? 0) + 1,
          last_sent_at: new Date().toISOString(),
          next_send_at: nextSend?.toISOString() ?? null,
          payload: {},
        }, { onConflict: "id" });

        await supabase.from("notifications").insert({
          user_id: enrollment.user_id,
          type: "reminder_inactive",
          title: MESSAGES.learner_inactive.title,
          message: MESSAGES.learner_inactive.message(),
          action_url: "/apprenant/dashboard",
          status: "unread",
          read: false,
        });

        stats.sent.learner++;
      }

      // === ADMIN REMINDERS ===
      
      // Get org admins
      const { data: admins } = await supabase
        .from("organization_members")
        .select("user_id")
        .eq("org_id", orgId)
        .in("role", ["org_owner", "org_admin"]);

      if (!admins?.length) continue;

      // 2e. Admin: pending docs to validate
      const { count: pendingDocsCount } = await supabase
        .from("learner_doc_checklist")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .eq("status", "submitted");

      if (pendingDocsCount && pendingDocsCount > 0) {
        for (const admin of admins) {
          const { data: existing } = await supabase
            .from("reminders")
            .select("id, send_count, next_send_at, last_sent_at")
            .eq("org_id", orgId)
            .eq("reminder_type", "admin_docs_pending")
            .eq("target_user_id", admin.user_id)
            .in("status", ["pending", "sent"])
            .maybeSingle();

          // Admin reminders: at least 1 day between sends
          if (existing?.last_sent_at) {
            const lastSent = new Date(existing.last_sent_at);
            const oneDayAgo = new Date();
            oneDayAgo.setDate(oneDayAgo.getDate() - 1);
            if (lastSent > oneDayAgo) {
              stats.skipped++;
              continue;
            }
          }

          stats.detected.admin++;

          const nextSend = getNextSendAt("admin_docs_pending", existing?.send_count ?? 0);
          await supabase.from("reminders").upsert({
            id: existing?.id,
            org_id: orgId,
            reminder_type: "admin_docs_pending",
            target_type: "admin",
            target_user_id: admin.user_id,
            status: "sent",
            send_count: (existing?.send_count ?? 0) + 1,
            last_sent_at: new Date().toISOString(),
            next_send_at: nextSend?.toISOString() ?? null,
            payload: { count: pendingDocsCount },
          }, { onConflict: "id" });

          await supabase.from("notifications").insert({
            user_id: admin.user_id,
            type: "admin_reminder",
            title: MESSAGES.admin_docs_pending.title,
            message: MESSAGES.admin_docs_pending.message(pendingDocsCount),
            action_url: "/admin/documents",
            status: "unread",
            read: false,
          });

          stats.sent.admin++;
        }
      }

      // 2f. Admin: blocked learners (learners with rejected or pending blocking docs)
      const { data: blockedLearners } = await supabase
        .from("learner_doc_checklist")
        .select(`
          enrollment:enrollments!inner(user_id)
        `)
        .eq("org_id", orgId)
        .in("status", ["pending", "rejected"])
        .eq("enrollment.status", "active");

      // Get unique blocked user count
      const uniqueBlocked = new Set((blockedLearners ?? []).map(b => (b.enrollment as any)?.user_id)).size;

      if (uniqueBlocked > 0) {
        for (const admin of admins) {
          const { data: existing } = await supabase
            .from("reminders")
            .select("id, send_count, last_sent_at")
            .eq("org_id", orgId)
            .eq("reminder_type", "admin_blocked_learners")
            .eq("target_user_id", admin.user_id)
            .in("status", ["pending", "sent"])
            .maybeSingle();

          // At least 2 days between blocked learner reminders
          if (existing?.last_sent_at) {
            const lastSent = new Date(existing.last_sent_at);
            const twoDaysAgo = new Date();
            twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
            if (lastSent > twoDaysAgo) {
              stats.skipped++;
              continue;
            }
          }

          stats.detected.admin++;

          const nextSend = getNextSendAt("admin_blocked_learners", existing?.send_count ?? 0);
          await supabase.from("reminders").upsert({
            id: existing?.id,
            org_id: orgId,
            reminder_type: "admin_blocked_learners",
            target_type: "admin",
            target_user_id: admin.user_id,
            status: "sent",
            send_count: (existing?.send_count ?? 0) + 1,
            last_sent_at: new Date().toISOString(),
            next_send_at: nextSend?.toISOString() ?? null,
            payload: { count: uniqueBlocked },
          }, { onConflict: "id" });

          await supabase.from("notifications").insert({
            user_id: admin.user_id,
            type: "admin_reminder",
            title: MESSAGES.admin_blocked_learners.title,
            message: MESSAGES.admin_blocked_learners.message(uniqueBlocked),
            action_url: "/admin/documents",
            status: "unread",
            read: false,
          });

          stats.sent.admin++;
        }
      }
    }

    return new Response(JSON.stringify({
      ok: true,
      timestamp: new Date().toISOString(),
      stats,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in process-reminders:", error);
    return new Response(JSON.stringify({ ok: false, error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
