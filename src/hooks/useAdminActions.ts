import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface AdminAction {
  action_type:
    | "admin_review_documents"
    | "admin_blocked_learners"
    | "admin_stale_learners"
    | "no_action";
  title: string;
  description: string;
  cta_label: string;
  cta_route: string;
  priority: number;
  count: number;
}

/**
 * Computes priority admin actions for the dashboard.
 * Returns up to 3 actions sorted by priority.
 */
export function useAdminActions() {
  const { orgId, loading: orgLoading } = useAuth();
  const [actions, setActions] = useState<AdminAction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (orgLoading || !orgId) return;

    const compute = async () => {
      try {
        const result: AdminAction[] = [];

        // 1. Documents submitted, waiting for review
        const { count: pendingDocs } = await supabase
          .from("learner_doc_checklist")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .eq("status", "submitted");

        if ((pendingDocs ?? 0) > 0) {
          result.push({
            action_type: "admin_review_documents",
            title: `${pendingDocs} document${(pendingDocs ?? 0) > 1 ? "s" : ""} à valider`,
            description: "Des apprenants attendent la validation de leurs pièces",
            cta_label: "Valider",
            cta_route: "/admin/documents",
            priority: 1,
            count: pendingDocs ?? 0,
          });
        }

        // 2. Learners blocked by missing/rejected blocking docs
        const { data: blockingItems } = await supabase
          .from("learner_doc_checklist")
          .select(`
            enrollment_id,
            status,
            requirement:formation_doc_requirements(is_blocking)
          `)
          .eq("org_id", orgId)
          .in("status", ["pending", "rejected"]);

        const blockedEnrollments = new Set(
          (blockingItems ?? [])
            .filter((item: any) => item.requirement?.is_blocking)
            .map((item: any) => item.enrollment_id)
        );

        if (blockedEnrollments.size > 0) {
          result.push({
            action_type: "admin_blocked_learners",
            title: `${blockedEnrollments.size} apprenant${blockedEnrollments.size > 1 ? "s" : ""} bloqué${blockedEnrollments.size > 1 ? "s" : ""}`,
            description: "Documents bloquants manquants ou rejetés",
            cta_label: "Voir les pièces",
            cta_route: "/admin/documents",
            priority: 2,
            count: blockedEnrollments.size,
          });
        }

        // 3. Learners with no lesson progress in last 14 days
        const fourteenDaysAgo = new Date();
        fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

        const { data: activeEnrollments } = await supabase
          .from("enrollments")
          .select("id, user_id")
          .eq("org_id", orgId)
          .eq("status", "active");

        if ((activeEnrollments ?? []).length > 0) {
          const enrollmentIds = (activeEnrollments ?? []).map((e) => e.id);

          const { data: recentActivity } = await supabase
            .from("lesson_progress")
            .select("enrollment_id")
            .eq("org_id", orgId)
            .gte("last_seen_at", fourteenDaysAgo.toISOString())
            .in("enrollment_id", enrollmentIds);

          const activeSet = new Set(
            (recentActivity ?? []).map((r) => r.enrollment_id)
          );
          const staleCount = enrollmentIds.filter(
            (id) => !activeSet.has(id)
          ).length;

          if (staleCount > 0) {
            result.push({
              action_type: "admin_stale_learners",
              title: `${staleCount} apprenant${staleCount > 1 ? "s" : ""} inactif${staleCount > 1 ? "s" : ""}`,
              description: "Aucune activité depuis plus de 14 jours",
              cta_label: "Voir les apprenants",
              cta_route: "/admin/utilisateurs",
              priority: 3,
              count: staleCount,
            });
          }
        }

        // Sort by priority
        result.sort((a, b) => a.priority - b.priority);
        setActions(result.length > 0 ? result : []);
      } catch (err) {
        console.error("useAdminActions error:", err);
        setActions([]);
      } finally {
        setLoading(false);
      }
    };

    compute();
  }, [orgId, orgLoading]);

  return { actions, loading };
}
