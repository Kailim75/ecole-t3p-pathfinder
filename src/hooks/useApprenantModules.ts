import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type VLearnerProgressRow = Database["public"]["Views"]["v_learner_progress"]["Row"];

export interface Enrollment {
  id: string; 
  formation_id: string; 
  formation_name: string; 
  formation_code: string; 
  org_id: string | null;
}

export interface ModuleItem {
  id: string; 
  code: string; 
  title: string; 
  description: string | null;
  order_index: number; 
  status: string; 
  progress_percent: number; 
  progress_id: string | null; 
  has_pdf: boolean; 
  locked_reason: string | null;
  total_lessons: number;
  completed_lessons: number;
  total_quizzes: number;
  best_quiz_score: number | null;
}

export function useApprenantModules() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [activeEnrollmentId, setActiveEnrollmentId] = useState<string | null>(null);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [strictMode, setStrictMode] = useState(false);

  // Load enrollments + active enrollment
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: enrollData } = await supabase
        .from("enrollments")
        .select("id, formation_id, org_id, formations(name, code)")
        .eq("user_id", user.id)
        .eq("status", "active");

      const list: Enrollment[] = (enrollData ?? []).map((e) => ({
        id: e.id,
        formation_id: e.formation_id,
        formation_name: e.formations?.name ?? "",
        formation_code: e.formations?.code ?? "",
        org_id: e.org_id,
      }));
      setEnrollments(list);

      const { data: ctx } = await supabase
        .from("user_training_context")
        .select("active_enrollment_id")
        .eq("user_id", user.id)
        .maybeSingle();

      const activeId = ctx?.active_enrollment_id;
      const valid = list.find((e) => e.id === activeId);
      
      if (valid) {
        setActiveEnrollmentId(valid.id);
      } else if (list.length > 0) {
        setActiveEnrollmentId(list[0].id);
        await supabase.rpc("set_active_enrollment", { p_enrollment_id: list[0].id });
      }

      // Check strict mode
      const targetEnrollment = valid ?? list[0];
      if (targetEnrollment?.org_id) {
        const { data: org } = await supabase
          .from("organizations")
          .select("lms_strict_mode")
          .eq("id", targetEnrollment.org_id)
          .single();
        setStrictMode(org?.lms_strict_mode ?? false);
      }

      setLoading(false);
    };
    load();
  }, [user]);

  // Fetch modules using v_learner_progress
  const fetchModules = useCallback(async () => {
    if (!activeEnrollmentId || !user) return;

    const { data: progressRows } = await supabase
      .from("v_learner_progress")
      .select("*")
      .eq("enrollment_id", activeEnrollmentId)
      .order("module_order");

    if (!progressRows || progressRows.length === 0) {
      setModules([]);
      return;
    }

    const moduleIds = progressRows.map((r) => r.module_id).filter((id): id is string => id !== null);

    // PDF check
    const { data: assets } = await supabase
      .from("module_assets")
      .select("module_id")
      .in("module_id", moduleIds)
      .eq("asset_type", "course_pdf")
      .eq("is_primary", true)
      .eq("status", "published");
    const pdfSet = new Set((assets ?? []).map((a) => a.module_id));

    // Strict mode: get quiz pass scores
    const quizPassScores = new Map<string, number>();
    if (strictMode && moduleIds.length) {
      const { data: quizzes } = await supabase
        .from("qcm_quizzes")
        .select("module_id, pass_score")
        .eq("is_published", true)
        .in("module_id", moduleIds);
      for (const q of quizzes ?? []) {
        quizPassScores.set(q.module_id, q.pass_score);
      }
    }

    const moduleList: ModuleItem[] = progressRows.map((row: VLearnerProgressRow, idx: number) => {
      let status = row.module_status ?? "locked";
      let locked_reason: string | null = null;

      if (strictMode) {
        // First module is always accessible
        if (idx === 0) {
          if (status === "locked") status = "not_started";
        } else {
          const prevRow = progressRows[idx - 1];
          const prevCompleted = prevRow.module_status === "completed";
          const prevPassScore = prevRow.module_id ? quizPassScores.get(prevRow.module_id) : undefined;
          const prevBestScore = prevRow.best_quiz_score ?? 0;
          const prevQuizPassed = prevPassScore === undefined || prevBestScore >= prevPassScore;

          if (!prevCompleted) {
            status = "locked";
            locked_reason = "Terminez le module précédent";
          } else if (!prevQuizPassed) {
            status = "locked";
            locked_reason = `Réussissez le quiz du module précédent (score min ${prevPassScore}%)`;
          }
        }
      } else {
        // Non-strict: all modules are accessible
        if (status === "locked") status = "not_started";
      }

      return {
        id: row.module_id ?? "",
        code: row.module_code ?? "",
        title: row.module_title ?? "",
        description: null, // v_learner_progress doesn't expose description
        order_index: row.module_order ?? 0,
        status,
        progress_percent: row.module_progress_percent ?? 0,
        progress_id: row.module_progress_id ?? null,
        has_pdf: row.module_id ? pdfSet.has(row.module_id) : false,
        locked_reason,
        total_lessons: Number(row.total_lessons ?? 0),
        completed_lessons: Number(row.completed_lessons ?? 0),
        total_quizzes: Number(row.total_quizzes ?? 0),
        best_quiz_score: row.best_quiz_score,
      };
    });

    setModules(moduleList);

    // Auto-create missing module_progress for the enrollment
    const enrollment = enrollments.find((e) => e.id === activeEnrollmentId);
    const missing = moduleList.filter((m) => !m.progress_id);
    
    if (missing.length > 0 && enrollment?.org_id) {
      const inserts = missing.map((m, idx) => ({
        org_id: enrollment.org_id!,
        enrollment_id: activeEnrollmentId,
        module_id: m.id,
        status: idx === 0 ? "in_progress" : "locked",
        progress_percent: 0,
      }));
      await supabase.from("module_progress").insert(inserts);
      
      // Refresh data from view
      const { data: fresh } = await supabase
        .from("v_learner_progress")
        .select("module_id, module_progress_id, module_status, module_progress_percent")
        .eq("enrollment_id", activeEnrollmentId);

      const freshMap = new Map((fresh ?? []).map((r) => [r.module_id, r]));
      setModules((prev) =>
        prev.map((m) => {
          const r = freshMap.get(m.id);
          return r
            ? { ...m, status: m.locked_reason ? "locked" : (r.module_status ?? m.status), progress_percent: r.module_progress_percent ?? m.progress_percent, progress_id: r.module_progress_id ?? m.progress_id }
            : m;
        })
      );
    }
  }, [activeEnrollmentId, enrollments, user, strictMode]);

  useEffect(() => { fetchModules(); }, [fetchModules]);

  const handleSwitchEnrollment = async (enrollmentId: string) => {
    setSwitching(true);
    try {
      await supabase.rpc("set_active_enrollment", { p_enrollment_id: enrollmentId });
      setActiveEnrollmentId(enrollmentId);
      toast.success("Formation active mise à jour");
    } catch {
      toast.error("Erreur lors du changement de formation");
    }
    setSwitching(false);
  };

  const activeEnrollment = enrollments.find((e) => e.id === activeEnrollmentId);

  return {
    enrollments,
    activeEnrollmentId,
    activeEnrollment,
    modules,
    loading,
    switching,
    handleSwitchEnrollment,
  };
}