import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type ReminderType =
  | "doc_missing"
  | "doc_rejected"
  | "module_abandoned"
  | "learner_inactive"
  | "admin_docs_pending"
  | "admin_blocked_learners";

export interface Reminder {
  id: string;
  org_id: string;
  reminder_type: ReminderType;
  target_type: "learner" | "admin";
  target_user_id: string;
  enrollment_id: string | null;
  checklist_item_id: string | null;
  module_id: string | null;
  status: "pending" | "sent" | "resolved" | "cancelled";
  payload: Record<string, any>;
  send_count: number;
  last_sent_at: string | null;
  next_send_at: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReminderStats {
  total_sent: number;
  pending_learner: number;
  pending_admin: number;
  resolved_today: number;
  by_type: Record<ReminderType, number>;
}

const REMINDER_LABELS: Record<ReminderType, string> = {
  doc_missing: "Document manquant",
  doc_rejected: "Document rejeté",
  module_abandoned: "Module abandonné",
  learner_inactive: "Inactivité apprenant",
  admin_docs_pending: "Docs à valider",
  admin_blocked_learners: "Apprenants bloqués",
};

export function useReminders(targetType?: "learner" | "admin") {
  const { orgId } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [stats, setStats] = useState<ReminderStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      let q = supabase
        .from("reminders" as any)
        .select("*")
        .eq("org_id", orgId)
        .in("status", ["pending", "sent", "resolved"])
        .order("last_sent_at", { ascending: false })
        .limit(100);

      if (targetType) q = q.eq("target_type", targetType);

      const { data, error } = await q;
      if (error) throw error;

      const rows = (data ?? []) as unknown as Reminder[];
      setReminders(rows);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const byType = {} as Record<ReminderType, number>;
      let pendingLearner = 0;
      let pendingAdmin = 0;
      let resolvedToday = 0;

      for (const r of rows) {
        if (r.status === "sent" && r.target_type === "learner") pendingLearner++;
        if (r.status === "sent" && r.target_type === "admin") pendingAdmin++;
        if (r.status === "resolved" && r.resolved_at && new Date(r.resolved_at) >= today) resolvedToday++;
        byType[r.reminder_type] = (byType[r.reminder_type] ?? 0) + (r.send_count ?? 1);
      }

      setStats({
        total_sent: rows.filter((r) => r.status === "sent").length,
        pending_learner: pendingLearner,
        pending_admin: pendingAdmin,
        resolved_today: resolvedToday,
        by_type: byType,
      });
    } finally {
      setLoading(false);
    }
  }, [orgId, targetType]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const resolveReminder = async (id: string) => {
    await supabase.rpc("resolve_reminder" as any, { p_reminder_id: id });
    await fetch();
  };

  const cancelReminder = async (id: string) => {
    await supabase.rpc("cancel_reminder" as any, { p_reminder_id: id });
    await fetch();
  };

  const triggerManualRun = async () => {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    const { data: { session } } = await supabase.auth.getSession();
    await globalThis.fetch(`https://${projectId}.supabase.co/functions/v1/process-reminders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token ?? ""}`,
      },
      body: JSON.stringify({}),
    });
    await fetch();
  };

  return {
    reminders,
    stats,
    loading,
    refresh: fetch,
    resolveReminder,
    cancelReminder,
    triggerManualRun,
    REMINDER_LABELS,
  };
}
