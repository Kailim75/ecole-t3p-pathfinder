import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, TrendingUp, Award, BarChart3, ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface CohortSummary {
  name: string;
  formation_type: string;
  students: number;
  progress: number;
  rate: number | null;
}

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [activeStudents, setActiveStudents] = useState(0);
  const [successRate, setSuccessRate] = useState<number | null>(null);
  const [engagementRate, setEngagementRate] = useState<number | null>(null);
  const [pendingCorrections, setPendingCorrections] = useState(0);
  const [cohorts, setCohorts] = useState<CohortSummary[]>([]);
  const [trainers, setTrainers] = useState<any[]>([]);

  useEffect(() => {
    const fetchAll = async () => {
      // Get apprenant user_ids
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "apprenant");
      const apprenantIds = (roles ?? []).map((r) => r.user_id);

      // Active students
      const { data: profiles } = await supabase.from("profiles").select("user_id, is_active, first_name, last_name, formation_type, updated_at").in("user_id", apprenantIds.length > 0 ? apprenantIds : ["none"]);
      const activeProfiles = (profiles ?? []).filter((p) => p.is_active);
      setActiveStudents(activeProfiles.length);

      // Engagement: active in last 7 days / total active
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const recentlyActive = activeProfiles.filter((p) => new Date(p.updated_at) > sevenDaysAgo);
      setEngagementRate(activeProfiles.length > 0 ? Math.round((recentlyActive.length / activeProfiles.length) * 100) : null);

      // QCM success rate
      const { data: attempts } = await supabase.from("qcm_attempts").select("score, completed_at").not("completed_at", "is", null);
      if (attempts && attempts.length > 0) {
        const passed = attempts.filter((a) => (a.score ?? 0) >= 70).length;
        setSuccessRate(Math.round((passed / attempts.length) * 100));
      }

      // Pending corrections
      const { count } = await supabase.from("exercise_submissions").select("id", { count: "exact", head: true }).eq("status", "en_attente");
      setPendingCorrections(count ?? 0);

      // Cohorts
      const { data: cohortsData } = await supabase.from("cohorts").select("id, name, formation_type, start_date, end_date");
      const { data: members } = await supabase.from("cohort_members").select("cohort_id, user_id, role_in_cohort").eq("role_in_cohort", "learner");
      const { data: progressData } = await supabase.from("course_progress").select("user_id, completed");
      const { data: courses } = await supabase.from("courses").select("id");
      const totalCourses = courses?.length ?? 1;

      const progressMap = new Map<string, number>();
      (progressData ?? []).forEach((p) => {
        if (p.completed) progressMap.set(p.user_id, (progressMap.get(p.user_id) ?? 0) + 1);
      });

      const cohortSummaries: CohortSummary[] = (cohortsData ?? []).map((c) => {
        const cohortMembers = (members ?? []).filter((m) => m.cohort_id === c.id);
        const studentCount = cohortMembers.length;
        const avgProgress = studentCount > 0
          ? Math.round(cohortMembers.reduce((sum, m) => sum + ((progressMap.get(m.user_id) ?? 0) / totalCourses) * 100, 0) / studentCount)
          : 0;
        return { name: c.name, formation_type: c.formation_type, students: studentCount, progress: avgProgress, rate: null };
      });
      setCohorts(cohortSummaries);

      // Trainer performance
      const { data: trainerRoles } = await supabase.from("user_roles").select("user_id").eq("role", "formateur");
      const trainerIds = (trainerRoles ?? []).map((r) => r.user_id);
      const { data: trainerProfiles } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", trainerIds.length > 0 ? trainerIds : ["none"]);

      const { data: graded } = await supabase.from("exercise_submissions").select("grade, user_id").not("grade", "is", null);

      const trainerList = (trainerProfiles ?? []).map((tp) => {
        // For now, count all graded submissions as trainer metrics (simplified)
        const grades = (graded ?? []).map((g) => g.grade ?? 0);
        const avgGrade = grades.length > 0 ? Math.round((grades.reduce((a, b) => a + b, 0) / grades.length) * 10) / 10 : null;
        return {
          name: `${tp.first_name} ${tp.last_name}`.trim() || "Sans nom",
          corrections: graded?.length ?? 0,
          avgGrade,
        };
      });
      setTrainers(trainerList);
      setLoading(false);
    };

    fetchAll();
  }, []);

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <div><Skeleton className="h-8 w-48" /><Skeleton className="h-4 w-32 mt-2" /></div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Direction</h1>
          <p className="text-muted-foreground">Vue globale de l'école</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{activeStudents}</p>
                  <p className="text-xs text-muted-foreground">Apprenants actifs</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <Award className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{successRate !== null ? `${successRate}%` : "N/A"}</p>
                  <p className="text-xs text-muted-foreground">Taux réussite QCM</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{engagementRate !== null ? `${engagementRate}%` : "N/A"}</p>
                  <p className="text-xs text-muted-foreground">Taux engagement</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center">
                  <ClipboardCheck className="w-5 h-5 text-info" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{pendingCorrections}</p>
                  <p className="text-xs text-muted-foreground">Corrections en attente</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cohorts/Promotions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Promotions actives</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {cohorts.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune promotion créée. Rendez-vous dans Promotions pour en créer une.</p>
            ) : (
              cohorts.map((promo, i) => (
                <div key={i} className="p-4 bg-muted rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{promo.name}</p>
                      <p className="text-xs text-muted-foreground">{promo.students} apprenants · {promo.formation_type.toUpperCase()}</p>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Progression moyenne</span>
                      <span>{promo.progress}%</span>
                    </div>
                    <Progress value={promo.progress} className="h-2" />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Performance formateurs */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Formateurs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {trainers.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun formateur enregistré</p>
            ) : (
              trainers.map((f, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                      {f.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{f.name}</p>
                      <p className="text-xs text-muted-foreground">{f.corrections} corrections</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">{f.avgGrade !== null ? `${f.avgGrade}/20` : "N/A"}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
