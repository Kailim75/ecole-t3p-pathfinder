import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface NavVisibility {
  showErrors: boolean;
  errorsCount: number;
  showFlashcards: boolean;
  showPlanning: boolean;
  showCertificats: boolean;
  showBadges: boolean;
  newQuizCount: number;
  newExamCount: number;
}

const defaults: NavVisibility = {
  showErrors: false,
  errorsCount: 0,
  showFlashcards: false,
  showPlanning: false,
  showCertificats: false,
  showBadges: false,
  newQuizCount: 0,
  newExamCount: 0,
};

export function useApprenantNavVisibility(): NavVisibility {
  const { user, orgId } = useAuth();
  const [vis, setVis] = useState<NavVisibility>(defaults);

  useEffect(() => {
    if (!user) return;
    const uid = user.id;

    const load = async () => {
      const result = { ...defaults };

      // 1. Errors: check if user has wrong answers in exam_attempts
      const { count: errCount } = await supabase
        .from("exam_attempts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", uid)
        .eq("status", "completed")
        .not("score", "is", null);

      // Simple heuristic: if they have completed attempts, they likely have errors
      if (errCount && errCount > 0) {
        result.showErrors = true;
        // We'll use a rough count; the actual errors page handles details
        result.errorsCount = errCount;
      }

      // 2. Flashcards: check if any flashcards exist for the org
      const { count: fcCount } = await supabase
        .from("flashcards")
        .select("id", { count: "exact", head: true })
        .eq("status", "published")
        .limit(1);

      result.showFlashcards = (fcCount ?? 0) > 0;

      // 3. Planning: check if user is in a cohort
      const { count: cohortCount } = await supabase
        .from("cohort_members")
        .select("id", { count: "exact", head: true })
        .eq("user_id", uid)
        .limit(1);

      result.showPlanning = (cohortCount ?? 0) > 0;

      // 4. Certificates: check if user has any or is close to completion
      const { count: certCount } = await supabase
        .from("certificates")
        .select("id", { count: "exact", head: true })
        .eq("user_id", uid)
        .limit(1);

      if ((certCount ?? 0) > 0) {
        result.showCertificats = true;
      } else {
        // Check if any module_progress > 80%
        const { data: progressData } = await supabase
          .from("module_progress")
          .select("progress_percent")
          .gte("progress_percent", 80)
          .limit(1);

        result.showCertificats = (progressData?.length ?? 0) > 0;
      }

      // 5. Badges: check if badges table has entries
      const { count: badgeCount } = await supabase
        .from("badges")
        .select("id", { count: "exact", head: true })
        .limit(1);

      result.showBadges = (badgeCount ?? 0) > 0;

      // 6. New quiz: exams published but not attempted by user
      if (orgId) {
        const { data: exams } = await supabase
          .from("exams")
          .select("id")
          .eq("is_published", true)
          .eq("org_id", orgId);

        if (exams && exams.length > 0) {
          const { data: attempted } = await supabase
            .from("exam_attempts")
            .select("exam_id")
            .eq("user_id", uid);

          const attemptedIds = new Set((attempted ?? []).map(a => a.exam_id));
          result.newExamCount = exams.filter(e => !attemptedIds.has(e.id)).length;
        }
      }

      setVis(result);
    };

    load();
  }, [user, orgId]);

  return vis;
}
