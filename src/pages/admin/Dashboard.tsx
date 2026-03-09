import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, TrendingUp, Award, ClipboardCheck, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import AdminActionsCard from "@/components/admin/AdminActionsCard";
import RemindersCard from "@/components/admin/RemindersCard";

interface CohortSummary {
  name: string;
  formation_type: string;
  students: number;
  progress: number;
}

export default function AdminDashboard() {
  const { orgId, loading: orgLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStudents, setActiveStudents] = useState(0);
  const [engagementRate, setEngagementRate] = useState<number | null>(null);
  const [avgProgress, setAvgProgress] = useState<number | null>(null);
  const [pendingCorrections, setPendingCorrections] = useState(0);
  const [cohorts, setCohorts] = useState<CohortSummary[]>([]);
  const [trainers, setTrainers] = useState<any[]>([]);

  useEffect(() => {
    if (orgLoading || !orgId) return;

    const fetchAll = async () => {
      try {
        // Get org members
        const { data: orgMembers, error: membersErr } = await supabase
          .from("organization_members")
          .select("user_id, role")
          .eq("org_id", orgId);
        if (membersErr) throw membersErr;

        const memberIds = (orgMembers ?? []).map((m) => m.user_id);
        if (memberIds.length === 0) { setLoading(false); return; }

        // Get learner IDs scoped to org
        const { data: roles } = await supabase
          .from("user_roles").select("user_id").eq("role", "apprenant").in("user_id", memberIds);
        const apprenantIds = (roles ?? []).map((r) => r.user_id);

        // Active students via lesson_progress (last_seen_at in last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const { data: recentLessons } = await supabase
          .from("lesson_progress")
          .select("enrollment_id")
          .eq("org_id", orgId)
          .gte("last_seen_at", sevenDaysAgo.toISOString());

        const activeEnrollmentIds = new Set((recentLessons ?? []).map((l) => l.enrollment_id));

        // Get enrollments to map to user_ids
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("id, user_id, formation_id")
          .eq("org_id", orgId)
          .eq("status", "active");

        const activeUserIds = new Set(
          (enrollments ?? []).filter((e) => activeEnrollmentIds.has(e.id)).map((e) => e.user_id)
        );

        setActiveStudents(activeUserIds.size);

        // Engagement rate: active users / total learners
        setEngagementRate(
          apprenantIds.length > 0
            ? Math.round((activeUserIds.size / apprenantIds.length) * 100)
            : null
        );

        // Average progression via module_progress
        const { data: modProgress } = await supabase
          .from("module_progress")
          .select("progress_percent, enrollment_id")
          .eq("org_id", orgId);

        if (modProgress && modProgress.length > 0) {
          const total = modProgress.reduce((sum, mp) => sum + (mp.progress_percent ?? 0), 0);
          setAvgProgress(Math.round(total / modProgress.length));
        } else {
          setAvgProgress(null);
        }

        // Pending corrections
        const { data: orgExercises } = await supabase.from("exercises").select("id").eq("org_id", orgId);
        const exerciseIds = (orgExercises ?? []).map((e) => e.id);
        if (exerciseIds.length > 0) {
          const { count } = await supabase
            .from("exercise_submissions")
            .select("id", { count: "exact", head: true })
            .eq("status", "en_attente")
            .in("exercise_id", exerciseIds);
          setPendingCorrections(count ?? 0);
        }

        // Cohorts scoped to org
        const { data: cohortsData } = await supabase
          .from("cohorts")
          .select("id, name, formation_type")
          .eq("org_id", orgId);
        const cohortIds = (cohortsData ?? []).map((c) => c.id);

        const { data: members } = cohortIds.length > 0
          ? await supabase.from("cohort_members").select("cohort_id, user_id").eq("role_in_cohort", "learner").in("cohort_id", cohortIds)
          : { data: [] };

        // Get module_progress per enrollment for cohort progress
        const enrollmentMap = new Map((enrollments ?? []).map((e) => [e.user_id, e.id]));

        const cohortSummaries: CohortSummary[] = (cohortsData ?? []).map((c) => {
          const cohortMembers = (members ?? []).filter((m) => m.cohort_id === c.id);
          const studentCount = cohortMembers.length;

          // Calculate avg progress from module_progress
          let totalProgress = 0;
          let progressCount = 0;
          cohortMembers.forEach((cm) => {
            const enrollmentId = enrollmentMap.get(cm.user_id);
            if (enrollmentId) {
              const userModProgress = (modProgress ?? []).filter((mp) => mp.enrollment_id === enrollmentId);
              if (userModProgress.length > 0) {
                const userAvg = userModProgress.reduce((s, p) => s + (p.progress_percent ?? 0), 0) / userModProgress.length;
                totalProgress += userAvg;
                progressCount++;
              }
            }
          });

          const progress = progressCount > 0 ? Math.round(totalProgress / progressCount) : 0;
          return { name: c.name, formation_type: c.formation_type, students: studentCount, progress };
        });
        setCohorts(cohortSummaries);

        // Trainer performance
        const formateurIds = (orgMembers ?? [])
          .filter((m) => ['org_trainer', 'org_admin', 'org_owner'].includes(m.role))
          .map((m) => m.user_id);

        const { data: trainerRoles } = await supabase
          .from("user_roles").select("user_id").eq("role", "formateur")
          .in("user_id", formateurIds.length > 0 ? formateurIds : ["none"]);
        const trainerUserIds = (trainerRoles ?? []).map((r) => r.user_id);

        const { data: trainerProfiles } = await supabase
          .from("profiles").select("user_id, first_name, last_name")
          .in("user_id", trainerUserIds.length > 0 ? trainerUserIds : ["none"]);

        // Fetch graded submissions with graded_by to attribute to trainers
        const { data: graded } = await supabase
          .from("exercise_submissions").select("grade, user_id, graded_by").not("grade", "is", null)
          .in("user_id", memberIds);

        const trainerList = (trainerProfiles ?? []).map((tp) => {
          // Filter submissions graded by this trainer
          const trainerGraded = (graded ?? []).filter((g: any) => g.graded_by === tp.user_id);
          const grades = trainerGraded.map((g: any) => g.grade ?? 0);
          const avgGrade = grades.length > 0 ? Math.round((grades.reduce((a: number, b: number) => a + b, 0) / grades.length) * 10) / 10 : null;
          return {
            name: `${tp.first_name} ${tp.last_name}`.trim() || "Sans nom",
            corrections: trainerGraded.length,
            avgGrade,
          };
        });
        setTrainers(trainerList);
        setLoading(false);
      } catch (err: any) {
        console.error("Dashboard fetch error:", err);
        setError(err.message || "Erreur lors du chargement des données");
        setLoading(false);
      }
    };

    fetchAll();
  }, [orgId, orgLoading]);

  if (loading || orgLoading) {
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

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Actions prioritaires */}
        <AdminActionsCard />

        {/* Relances automatiques */}
        <RemindersCard />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{activeStudents}</p>
                  <p className="text-xs text-muted-foreground">Actifs (7 jours)</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{avgProgress !== null ? `${avgProgress}%` : "N/A"}</p>
                  <p className="text-xs text-muted-foreground">Progression moy.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Award className="w-5 h-5 text-secondary" />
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
