import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, FileText, Brain, TrendingUp, Clock, CheckCircle } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

export default function ApprenantDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [progressGlobal, setProgressGlobal] = useState(0);
  const [completedCourses, setCompletedCourses] = useState(0);
  const [totalCourses, setTotalCourses] = useState(0);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [pendingExercises, setPendingExercises] = useState<any[]>([]);
  const [niveauExamen, setNiveauExamen] = useState<"vert" | "orange" | "rouge">("rouge");

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      // Profile
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();
      setProfile(prof);

      // Days left
      if (prof?.end_date) {
        const diff = Math.ceil((new Date(prof.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        setDaysLeft(Math.max(0, diff));
      }

      // Courses for user's formation
      const { data: courses } = await supabase
        .from("courses")
        .select("id")
        .eq("formation_type", prof?.formation_type ?? "vtc");
      setTotalCourses(courses?.length ?? 0);

      // Progress
      const { data: progress } = await supabase
        .from("course_progress")
        .select("course_id, completed")
        .eq("user_id", user.id);
      const completed = (progress ?? []).filter((p) => p.completed).length;
      setCompletedCourses(completed);
      const total = courses?.length ?? 1;
      const pct = Math.round((completed / total) * 100);
      setProgressGlobal(pct);

      // Last QCM score
      const { data: attempts } = await supabase
        .from("qcm_attempts")
        .select("score")
        .eq("user_id", user.id)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(1);
      if (attempts && attempts.length > 0) {
        setLastScore(attempts[0].score);
      }

      // Determine exam readiness
      const { data: allAttempts } = await supabase
        .from("qcm_attempts")
        .select("score")
        .eq("user_id", user.id)
        .not("completed_at", "is", null);
      if (allAttempts && allAttempts.length > 0) {
        const avg = allAttempts.reduce((s, a) => s + (a.score ?? 0), 0) / allAttempts.length;
        setNiveauExamen(avg >= 70 ? "vert" : avg >= 50 ? "orange" : "rouge");
      }

      // Pending exercises (submitted, awaiting grade)
      const { data: subs } = await supabase
        .from("exercise_submissions")
        .select("id, exercise_id, status, submitted_at")
        .eq("user_id", user.id)
        .eq("status", "en_attente");
      const { data: exercises } = await supabase.from("exercises").select("id, title, due_date");
      const exMap = new Map((exercises ?? []).map((e) => [e.id, e]));

      // Also find exercises not yet submitted
      const submittedExIds = new Set((subs ?? []).map((s) => s.exercise_id));
      const { data: allSubs } = await supabase.from("exercise_submissions").select("exercise_id").eq("user_id", user.id);
      const allSubmittedIds = new Set((allSubs ?? []).map((s) => s.exercise_id));

      const pending: any[] = [];
      (exercises ?? []).forEach((ex) => {
        if (!allSubmittedIds.has(ex.id)) {
          const dueDate = ex.due_date ? new Date(ex.due_date) : null;
          const daysUntilDue = dueDate ? Math.ceil((dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : null;
          pending.push({
            title: ex.title,
            deadline: daysUntilDue !== null ? (daysUntilDue <= 1 ? "Demain" : `${daysUntilDue} jours`) : "Pas de date",
            status: daysUntilDue !== null && daysUntilDue <= 2 ? "urgent" : "normal",
          });
        }
      });
      setPendingExercises(pending.slice(0, 5));
      setLoading(false);
    };
    fetch();
  }, [user]);

  const niveauConfig = {
    vert: { label: "Prêt", className: "bg-success text-success-foreground" },
    orange: { label: "En cours", className: "bg-warning text-warning-foreground" },
    rouge: { label: "À renforcer", className: "bg-destructive text-destructive-foreground" },
  };
  const niveau = niveauConfig[niveauExamen];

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
            {profile?.formation_type ? `Formation ${profile.formation_type.toUpperCase()}` : "Votre progression"}
          </p>
        </div>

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
                  <Brain className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <Badge className={niveau.className}>{niveau.label}</Badge>
                  <p className="text-xs text-muted-foreground mt-1">Niveau examen</p>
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

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{completedCourses}/{totalCourses}</p>
                  <p className="text-xs text-muted-foreground">Cours terminés</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Progression globale</CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={progressGlobal} className="h-3" />
            <p className="text-sm text-muted-foreground mt-2">{completedCourses} cours complétés sur {totalCourses}</p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-4">
          <Card className="cursor-pointer hover:border-primary transition-colors" onClick={() => navigate("/apprenant/cours")}>
            <CardContent className="pt-5 pb-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <p className="font-medium text-sm">Continuer le cours</p>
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
