import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface NextAction {
  action_type:
    | "document_required"
    | "document_resubmit"
    | "resume_lesson"
    | "resume_module"
    | "start_module"
    | "take_quiz"
    | "completed"
    | "no_enrollment";
  title: string;
  description: string;
  cta_label: string;
  cta_route: string;
  priority: number;
  blocking: boolean;
}

/**
 * Computes the single most important next action for a learner.
 * Priority order:
 *  1. Blocking document missing / rejected
 *  2. Lesson or module in progress
 *  3. Next available module not started
 *  4. Quiz available
 *  5. Completed
 */
export function useNextAction() {
  const { user } = useAuth();
  const [action, setAction] = useState<NextAction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const compute = async () => {
      try {
        // 1. Get active enrollment
        const { data: enrollmentId } = await supabase.rpc("get_active_enrollment_id");
        if (!enrollmentId) {
          setAction({
            action_type: "no_enrollment",
            title: "Choisissez votre formation",
            description: "Inscrivez-vous à une formation pour commencer",
            cta_label: "Choisir",
            cta_route: "/apprenant/choisir-formation",
            priority: 0,
            blocking: true,
          });
          setLoading(false);
          return;
        }

        // 2. Check blocking documents
        const { data: checklistItems } = await supabase
          .from("learner_doc_checklist")
          .select(`
            id, status, rejection_reason,
            requirement:formation_doc_requirements(label, is_blocking)
          `)
          .eq("enrollment_id", enrollmentId);

        const blockingDocs = (checklistItems ?? []).filter(
          (item: any) => item.requirement?.is_blocking
        );

        // Rejected docs first (resubmit), then pending docs
        const rejectedDoc = blockingDocs.find((d: any) => d.status === "rejected");
        if (rejectedDoc) {
          setAction({
            action_type: "document_resubmit",
            title: `Renvoyez : ${(rejectedDoc as any).requirement?.label}`,
            description: (rejectedDoc as any).rejection_reason
              ? `Motif : ${(rejectedDoc as any).rejection_reason}`
              : "Ce document a été rejeté, veuillez le renvoyer",
            cta_label: "Renvoyer le document",
            cta_route: "/apprenant/documents",
            priority: 1,
            blocking: true,
          });
          setLoading(false);
          return;
        }

        const pendingDoc = blockingDocs.find(
          (d: any) => d.status === "pending"
        );
        if (pendingDoc) {
          setAction({
            action_type: "document_required",
            title: `Déposez : ${(pendingDoc as any).requirement?.label}`,
            description: "Ce document est requis pour accéder à votre formation",
            cta_label: "Déposer le document",
            cta_route: "/apprenant/documents",
            priority: 1,
            blocking: true,
          });
          setLoading(false);
          return;
        }

        // 3. Module/lesson progress — use v_learner_progress
        const { data: progressRows } = await supabase
          .from("v_learner_progress" as any)
          .select("*")
          .eq("enrollment_id", enrollmentId)
          .order("module_order");

        const modules = (progressRows as any[]) ?? [];

        // Find module in progress (has started lessons but not completed)
        const inProgressModule = modules.find(
          (m) => m.module_status === "in_progress"
        );
        if (inProgressModule) {
          const completedLessons = inProgressModule.completed_lessons ?? 0;
          const totalLessons = inProgressModule.total_lessons ?? 0;
          setAction({
            action_type: "resume_module",
            title: `Reprenez : ${inProgressModule.module_title}`,
            description: `${completedLessons}/${totalLessons} leçons terminées`,
            cta_label: "Continuer",
            cta_route: "/apprenant/modules",
            priority: 2,
            blocking: false,
          });
          setLoading(false);
          return;
        }

        // Find first not-started module (status = locked or not_started, but not completed)
        const nextModule = modules.find(
          (m) =>
            m.module_status !== "completed" && m.module_status !== "in_progress"
        );
        if (nextModule) {
          setAction({
            action_type: "start_module",
            title: `Commencez : ${nextModule.module_title}`,
            description: `${nextModule.total_lessons ?? 0} leçons à découvrir`,
            cta_label: "Commencer",
            cta_route: "/apprenant/modules",
            priority: 3,
            blocking: false,
          });
          setLoading(false);
          return;
        }

        // All modules completed
        setAction({
          action_type: "completed",
          title: "Parcours à jour ✓",
          description: "Tous vos modules sont terminés. Préparez votre examen !",
          cta_label: "Examen blanc",
          cta_route: "/apprenant/examens",
          priority: 5,
          blocking: false,
        });
      } catch (err) {
        console.error("useNextAction error:", err);
        setAction(null);
      } finally {
        setLoading(false);
      }
    };

    compute();
  }, [user]);

  return { action, loading };
}
