import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface Badge {
  key: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  threshold: number;
  earned: boolean;
  earned_at?: string;
}

interface Streak {
  current_streak: number;
  best_streak: number;
  last_activity_date: string | null;
}

interface Readiness {
  readiness_score: number;
  status: string;
  weak_areas: { module: string; submodule?: string; error_rate: number }[];
}

interface NextAction {
  type: "errors" | "flashcards" | "quiz";
  title: string;
  description: string;
  action_url: string;
  icon: string;
}

export function useBadges() {
  const { user } = useAuth();
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [{ data: allBadges }, { data: userBadges }] = await Promise.all([
        supabase.from("badges").select("*").order("category"),
        supabase.from("user_badges").select("badge_key, earned_at").eq("user_id", user.id),
      ]);
      const earnedMap = new Map((userBadges ?? []).map((ub: any) => [ub.badge_key, ub.earned_at]));
      setBadges(
        (allBadges ?? []).map((b: any) => ({
          key: b.key,
          title: b.title,
          description: b.description,
          category: b.category,
          icon: b.icon,
          threshold: b.threshold,
          earned: earnedMap.has(b.key),
          earned_at: earnedMap.get(b.key),
        }))
      );
      setLoading(false);
    };
    load();
  }, [user]);

  return { badges, loading };
}

export function useStreak() {
  const { user } = useAuth();
  const [streak, setStreak] = useState<Streak>({ current_streak: 0, best_streak: 0, last_activity_date: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("user_streaks")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) setStreak(data as any);
      setLoading(false);
    };
    load();
  }, [user]);

  const recordActivity = async () => {
    if (!user) return;
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

    if (streak.last_activity_date === today) return; // Already counted

    let newStreak = 1;
    if (streak.last_activity_date === yesterday) {
      newStreak = streak.current_streak + 1;
    }
    const bestStreak = Math.max(streak.best_streak, newStreak);

    const { error } = await supabase.from("user_streaks").upsert({
      user_id: user.id,
      current_streak: newStreak,
      best_streak: bestStreak,
      last_activity_date: today,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

    if (!error) {
      setStreak({ current_streak: newStreak, best_streak: bestStreak, last_activity_date: today });
    }
  };

  return { streak, loading, recordActivity };
}

export function useReadiness() {
  const { user } = useAuth();
  const [readiness, setReadiness] = useState<Readiness>({ readiness_score: 0, status: "À renforcer", weak_areas: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("user_readiness")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        setReadiness({
          readiness_score: Number(data.readiness_score),
          status: data.status,
          weak_areas: (data.weak_areas as any) ?? [],
        });
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const computeAndSave = async () => {
    if (!user) return;
    // Get last 10 completed attempts
    const { data: attempts } = await supabase
      .from("qcm_attempts")
      .select("score, module, submodule_id, answers, correct_answers, total_questions")
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .limit(10);

    if (!attempts || attempts.length === 0) return;

    // Weighted average (more recent = higher weight)
    let totalWeight = 0;
    let weightedSum = 0;
    attempts.forEach((a, i) => {
      const weight = attempts.length - i; // most recent gets highest weight
      totalWeight += weight;
      weightedSum += (a.score ?? 0) * weight;
    });
    const score = Math.round(weightedSum / totalWeight);

    let status: string;
    if (score >= 80) status = "Très prêt";
    else if (score >= 70) status = "Prêt";
    else if (score >= 55) status = "Presque";
    else status = "À renforcer";

    // Weak areas: modules with lowest scores
    const moduleScores = new Map<string, { total: number; count: number }>();
    attempts.forEach((a) => {
      const mod = a.module ?? "Général";
      const existing = moduleScores.get(mod) ?? { total: 0, count: 0 };
      existing.total += a.score ?? 0;
      existing.count += 1;
      moduleScores.set(mod, existing);
    });

    const weakAreas = Array.from(moduleScores.entries())
      .map(([module, { total, count }]) => ({
        module,
        error_rate: Math.round(100 - total / count),
      }))
      .filter((w) => w.error_rate > 30)
      .sort((a, b) => b.error_rate - a.error_rate)
      .slice(0, 3);

    await supabase.from("user_readiness").upsert({
      user_id: user.id,
      readiness_score: score,
      status,
      weak_areas: weakAreas,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

    setReadiness({ readiness_score: score, status, weak_areas: weakAreas });
  };

  return { readiness, loading, computeAndSave };
}

export function useNextActions() {
  const { user } = useAuth();
  const [actions, setActions] = useState<NextAction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const result: NextAction[] = [];

      // 1. Check recent errors
      const { data: recentAttempts } = await supabase
        .from("qcm_attempts")
        .select("score")
        .eq("user_id", user.id)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(3);

      const hasRecentErrors = recentAttempts?.some((a) => (a.score ?? 100) < 70);
      if (hasRecentErrors) {
        result.push({
          type: "errors",
          title: "Réviser mes erreurs",
          description: "Tu as des erreurs récentes à retravailler",
          action_url: "/apprenant/erreurs",
          icon: "🔄",
        });
      }

      // 2. Check flashcard backlog
      const { count: toReviewCount } = await supabase
        .from("flashcard_progress")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "to_review");

      if ((toReviewCount ?? 0) > 0) {
        result.push({
          type: "flashcards",
          title: "Flashcards à revoir",
          description: `${toReviewCount} carte${(toReviewCount ?? 0) > 1 ? "s" : ""} en attente de révision`,
          action_url: "/apprenant/flashcards",
          icon: "🃏",
        });
      }

      // 3. Weakest module quiz
      const { data: readiness } = await supabase
        .from("user_readiness")
        .select("weak_areas")
        .eq("user_id", user.id)
        .maybeSingle();

      const weakAreas = (readiness?.weak_areas as any[]) ?? [];
      if (weakAreas.length > 0) {
        result.push({
          type: "quiz",
          title: `Quiz : ${weakAreas[0].module}`,
          description: `Renforce ton point faible (${weakAreas[0].error_rate}% d'erreurs)`,
          action_url: "/apprenant/quiz",
          icon: "🎯",
        });
      }

      // Fallback if no actions
      if (result.length === 0) {
        result.push({
          type: "quiz",
          title: "Faire un quiz",
          description: "Continue ta progression avec un quiz",
          action_url: "/apprenant/quiz",
          icon: "🧠",
        });
      }

      setActions(result.slice(0, 3));
      setLoading(false);
    };
    load();
  }, [user]);

  return { actions, loading };
}

interface EvaluateResult {
  ok: boolean;
  earned: string[];
  error_code?: string;
  error_message?: string;
}

export function useEvaluateBadges() {
  const { user } = useAuth();

  const evaluate = async (): Promise<EvaluateResult> => {
    if (!user) return { ok: true, earned: [] };

    try {
      // Get current earned badges
      const { data: earned, error: earnedErr } = await supabase
        .from("user_badges")
        .select("badge_key")
        .eq("user_id", user.id);
      if (earnedErr) throw earnedErr;
      const earnedKeys = new Set((earned ?? []).map((e: any) => e.badge_key));

      // Get all badge keys to validate against
      const { data: allBadges } = await supabase.from("badges").select("key");
      const validKeys = new Set((allBadges ?? []).map((b: any) => b.key));

      // Get stats in parallel
      const [
        { count: quizCount },
        { data: streakData },
        { data: attempts },
        { count: errorReviewCount },
        { count: flashcardSessions },
      ] = await Promise.all([
        supabase.from("qcm_attempts").select("*", { count: "exact", head: true }).eq("user_id", user.id).not("completed_at", "is", null),
        supabase.from("user_streaks").select("current_streak, best_streak").eq("user_id", user.id).maybeSingle(),
        supabase.from("qcm_attempts").select("score, total_questions, mode, module").eq("user_id", user.id).not("completed_at", "is", null),
        supabase.from("qcm_attempts").select("*", { count: "exact", head: true }).eq("user_id", user.id).eq("mode", "errors").not("completed_at", "is", null),
        supabase.from("flashcard_progress").select("*", { count: "exact", head: true }).eq("user_id", user.id),
      ]);

      const totalActivities = (quizCount ?? 0) + ((flashcardSessions ?? 0) > 0 ? 1 : 0);
      const qc = quizCount ?? 0;
      const streak = (streakData as any)?.current_streak ?? 0;
      const bestStreak = (streakData as any)?.best_streak ?? 0;
      const maxStreak = Math.max(streak, bestStreak);
      const allAttempts = attempts ?? [];
      const scoresAbove70 = allAttempts.filter((a: any) => (a.score ?? 0) >= 70).length;
      const has100 = allAttempts.some((a: any) => (a.score ?? 0) >= 100 && (a.total_questions ?? 0) >= 10);
      const has90 = allAttempts.some((a: any) => (a.score ?? 0) >= 90);
      const examPassed = allAttempts.some((a: any) => a.mode === "exam" && (a.score ?? 0) >= 70);
      const errReviews = errorReviewCount ?? 0;

      const badgesToCheck: { key: string; condition: boolean }[] = [
        { key: "premier_pas", condition: totalActivities >= 1 },
        { key: "apprenti", condition: qc >= 5 },
        { key: "etudiant_assidu", condition: qc >= 10 },
        { key: "expert_herbe", condition: qc >= 25 },
        { key: "maitre_quiz", condition: qc >= 50 },
        { key: "sans_faute", condition: has100 },
        { key: "reussite", condition: scoresAbove70 >= 1 },
        { key: "bonne_voie", condition: scoresAbove70 >= 10 },
        { key: "examen_reussi", condition: examPassed },
        { key: "excellence", condition: has90 },
        { key: "regulier", condition: maxStreak >= 3 },
        { key: "semaine_parfaite", condition: maxStreak >= 7 },
        { key: "determination", condition: maxStreak >= 14 },
        { key: "inarretable", condition: maxStreak >= 30 },
        { key: "perseverant", condition: errReviews >= 5 },
      ];

      // Explorer badge — uses canonical modules + module_progress
      const { data: profile } = await supabase
        .from("profiles").select("formation_type").eq("user_id", user.id).maybeSingle();
      if (profile?.formation_type) {
        // Get user's enrollment to find their modules
        const { data: enrollment } = await supabase
          .from("enrollments").select("id").eq("user_id", user.id).limit(1).maybeSingle();

        if (enrollment) {
          // Get all required modules for the enrollment via formation_modules
          const { data: fmLinks } = await supabase
            .from("formation_modules")
            .select("module_id")
            .eq("formation_id", (await supabase.from("enrollments").select("formation_id").eq("id", enrollment.id).single()).data?.formation_id ?? "");

          const requiredModuleIds = new Set((fmLinks ?? []).map((fm: any) => fm.module_id));

          if (requiredModuleIds.size > 0) {
            // Get progress for those modules
            const { data: modProgress } = await supabase
              .from("module_progress")
              .select("module_id, progress_percent")
              .eq("enrollment_id", enrollment.id);

            const visitedModules = new Set(
              (modProgress ?? []).filter((mp: any) => (mp.progress_percent ?? 0) > 0).map((mp: any) => mp.module_id)
            );

            // Also count modules covered by quiz attempts
            const attemptModules = new Set(allAttempts.map((a: any) => a.module).filter(Boolean));

            badgesToCheck.push({
              key: "explorateur",
              condition: [...requiredModuleIds].every((mid) => visitedModules.has(mid)) || attemptModules.size >= requiredModuleIds.size,
            });
          }
        }
      }

      // Award new badges (idempotent via upsert + ON CONFLICT)
      const newBadges: string[] = [];
      for (const { key, condition } of badgesToCheck) {
        if (!validKeys.has(key)) {
          console.warn(`[Badges] Badge "${key}" not found in badges table, skipping`);
          continue;
        }
        if (condition && !earnedKeys.has(key)) {
          const { error } = await supabase.from("user_badges").upsert(
            { user_id: user.id, badge_key: key },
            { onConflict: "user_id,badge_key" }
          );
          if (error) {
            // Duplicate = already earned, not a real error
            if (error.code === "23505") continue;
            console.warn(`[Badges] Failed to award "${key}":`, error.message);
            continue;
          }
          newBadges.push(key);
        }
      }

      // Create notifications for new badges
      if (newBadges.length > 0) {
        const { data: badgeDetails } = await supabase
          .from("badges").select("key, title, icon").in("key", newBadges);
        for (const badge of badgeDetails ?? []) {
          await supabase.from("notifications").insert({
            user_id: user.id,
            type: "badge_earned",
            title: `${badge.icon} Badge débloqué !`,
            message: `Tu as obtenu le badge "${badge.title}"`,
            action_url: "/apprenant/badges",
            status: "unread",
            read: false,
          });
        }
      }

      return { ok: true, earned: newBadges };
    } catch (err: any) {
      console.error("[Badges] evaluate() failed:", err);
      return { ok: false, earned: [], error_code: err?.code ?? "UNKNOWN", error_message: err?.message ?? String(err) };
    }
  };

  return { evaluate };
}
