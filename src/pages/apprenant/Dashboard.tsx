import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, FileText, Brain, TrendingUp, Clock, Flame, Target, ArrowRight } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useStreak, useReadiness, useNextActions, useEvaluateBadges } from "@/hooks/useGamification";
import NextActionBanner from "@/components/apprenant/NextActionBanner";

export default function ApprenantDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [progressGlobal, setProgressGlobal] = useState(0);
  const [completedModules, setCompletedModules] = useState(0);
  const [totalModules, setTotalModules] = useState(0);
  const [formationName, setFormationName] = useState<string | null>(null);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [pendingExercises, setPendingExercises] = useState<any[]>([]);
  const [earnedBadgeCount, setEarnedBadgeCount] = useState(0);

  const { streak } = useStreak();
  const { readiness } = useReadiness();
  const { actions: nextActions, loading: actionsLoading } = useNextActions();

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      // Profile (for name + end_date)
      const { data: prof } = await supabase
        .from("profiles").select("*").eq("user_id", user.id).single();
      setProfile(prof);

      if (prof?.end_date) {
        const diff = Math.ceil((new Date(prof.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        setDaysLeft(Math.max(0, diff));
      }

      // Active enrollment + formation + module progress
      const { data: enrollmentId } = await supabase.rpc("get_active_enrollment_id");

      if (enrollmentId) {
        const { data: enrollment } = await supabase
          .from("enrollments")
          .select("id, formation_id, formations(name, code)")
          .eq("id", enrollmentId)
          .single();

        if (enrollment) {
          const formation = enrollment.formations as any;
          setFormationName(formation?.name ?? null);

          // Required modules for this formation
          const { data: fmods } = await supabase
            .from("formation_modules")
            .select("module_id")
            .eq("formation_id", enrollment.formation_id)
            .eq("is_required", true);

          const requiredCount = fmods?.length ?? 0;
          setTotalModules(requiredCount);

          // Module progress for this enrollment
          const { data: progress } = await supabase
            .from("module_progress")
            .select("module_id, progress_percent, status")
            .eq("enrollment_id", enrollmentId);

          const completed = (progress ?? []).filter(p => p.status === "completed").length;
          setCompletedModules(completed);

          if (requiredCount > 0) {
            const progressMap = new Map(
              (progress ?? []).map(p => [p.module_id, p.progress_percent ?? 0])
            );
            const requiredModuleIds = (fmods ?? []).map(f => f.module_id);
            const totalPercent = requiredModuleIds.reduce(
              (sum, mid) => sum + (progressMap.get(mid) ?? 0), 0
            );
            setProgressGlobal(Math.round(totalPercent / requiredCount));
          }
        }
      }

      // Last QCM score
      const { data: attempts } = await supabase
        .from("qcm_attempts").select("score").eq("user_id", user.id)
        .not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(1);
      if (attempts?.length) setLastScore(attempts[0].score);

      // Earned badges count
      const { count } = await supabase
        .from("user_badges").select("*", { count: "exact", head: true }).eq("user_id", user.id);
      setEarnedBadgeCount(count ?? 0);

      // Pending exercises
      const { data: allSubs } = await supabase
        .from("exercise_submissions").select("exercise_id").eq("user_id", user.id);
      const submittedIds = new Set((allSubs ?? []).map((s) => s.exercise_id));
      const { data: exercises } = await supabase.from("exercises").select("id, title, due_date");
      const pending = (exercises ?? [])
        .filter((ex) => !submittedIds.has(ex.id))
        .map((ex) => {
          const dueDate = ex.due_date ? new Date(ex.due_date) : null;
          const daysUntilDue = dueDate ? Math.ceil((dueDate.getTime() - Date.now()) / 86400000) : null;
          return {
            title: ex.title,
            deadline: daysUntilDue !== null ? (daysUntilDue <= 1 ? "Demain" : `${daysUntilDue} jours`) : "Pas de date",
            status: daysUntilDue !== null && daysUntilDue <= 2 ? "urgent" : "normal",
          };
        }).slice(0, 5);
      setPendingExercises(pending);
      setLoading(false);
    };
    fetchData();
  }, [user]);

  const readinessColors: Record<string, string> = {
    "Très prêt": "bg-success text-success-foreground",
    "Prêt": "bg-success text-success-foreground",
    "Presque": "bg-warning text-warning-foreground",
    "À renforcer": "bg-destructive text-destructive-foreground",
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-32" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Bonjour {profile?.first_name || ""} 👋</h1>
          <p className="text-muted-foreground">
            {formationName ?? "Votre progression"}
          </p>
        </div>

        {/* Hero CTA — Next Best Action */}
        <Card
          className="bg-primary text-primary-foreground cursor-pointer hover:bg-primary/90 transition-colors"
          onClick={() => navigate(progressGlobal < 100 ? "/apprenant/modules" : "/apprenant/examens")}
        >
          <CardContent className="pt-5 pb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">
                {progressGlobal < 100 ? "Continuer ma formation" : "Lancer un examen blanc"}
              </h2>
              <p className="text-sm text-primary-foreground/80 mt-0.5">
                {progressGlobal < 100
                  ? `${completedModules}/${totalModules} modules complétés · ${progressGlobal}%`
                  : "Tous les modules terminés — testez-vous !"}
              </p>
            </div>
            <ArrowRight className="w-6 h-6 shrink-0" />
          </CardContent>
        </Card>

        {/* Stats row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{progressGlobal}%</p>
                  <p className="text-xs text-muted-foreground">Progression</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Target className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <Badge className={readinessColors[readiness.status] ?? "bg-muted text-muted-foreground"}>
                    {readiness.status}
                  </Badge>
                  <p className="text-xs text-muted-foreground mt-1">Niveau examen</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Flame className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{streak.current_streak}j</p>
                  <p className="text-xs text-muted-foreground">Streak 🔥</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{daysLeft !== null ? `${daysLeft}j` : "—"}</p>
                  <p className="text-xs text-muted-foreground">Restants</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Readiness + Progress */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Objectif examen : 70%</CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={readiness.readiness_score} className="h-3" />
              <p className="text-sm text-muted-foreground mt-2">
                Score actuel : {readiness.readiness_score}% — {readiness.status}
              </p>
              {readiness.weak_areas.length > 0 && (
                <div className="mt-3 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Points faibles :</p>
                  {readiness.weak_areas.map((w, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span>{w.module}</span>
                      <span className="text-destructive">{w.error_rate}% d'erreurs</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Progression modules</CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={progressGlobal} className="h-3" />
              <p className="text-sm text-muted-foreground mt-2">
                {completedModules} module{completedModules > 1 ? "s" : ""} complété{completedModules > 1 ? "s" : ""} sur {totalModules}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <div
                  className="flex items-center gap-2 text-sm text-primary cursor-pointer hover:underline"
                  onClick={() => navigate("/apprenant/badges")}
                >
                  <span>🏅 {earnedBadgeCount} badges</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Next Actions */}
        {!actionsLoading && nextActions.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">🎯 À faire maintenant</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-3 gap-3">
                {nextActions.map((action, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg bg-muted hover:bg-accent cursor-pointer transition-colors"
                    onClick={() => navigate(action.action_url)}
                  >
                    <div className="text-2xl mb-1">{action.icon}</div>
                    <p className="font-medium text-sm">{action.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{action.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => navigate("/apprenant/modules")}>
            <CardContent className="pt-5 pb-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <p className="font-medium text-sm">Continuer les modules</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:border-secondary transition-colors" onClick={() => navigate("/apprenant/examens")}>
            <CardContent className="pt-5 pb-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 flex items-center justify-center">
                <Brain className="w-6 h-6 text-secondary" />
              </div>
              <p className="font-medium text-sm">Examen blanc</p>
              <p className="text-xs text-muted-foreground">
                {lastScore !== null ? `Dernier score : ${lastScore}%` : "Aucun score"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pending exercises */}
        {pendingExercises.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Exercices à rendre
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingExercises.map((ex, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div>
                    <p className="font-medium text-sm">{ex.title}</p>
                    <p className="text-xs text-muted-foreground">Échéance : {ex.deadline}</p>
                  </div>
                  <Badge variant={ex.status === "urgent" ? "destructive" : "secondary"}>
                    {ex.status === "urgent" ? "Urgent" : "À faire"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}