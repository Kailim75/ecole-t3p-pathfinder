import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Users, TrendingUp, Award, ClipboardCheck, AlertCircle, 
  LayoutDashboard, RefreshCw, ArrowRight, GraduationCap,
  FileText, Calendar, ChevronRight, Sparkles
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import AdminActionsCard from "@/components/admin/AdminActionsCard";
import RemindersCard from "@/components/admin/RemindersCard";
import { useNavigate } from "react-router-dom";

interface CohortSummary {
  name: string;
  formation_type: string;
  students: number;
  progress: number;
}

export default function AdminDashboard() {
  const { orgId, loading: orgLoading } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStudents, setActiveStudents] = useState(0);
  const [totalStudents, setTotalStudents] = useState(0);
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
        setTotalStudents(apprenantIds.length);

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
          {/* Header skeleton */}
          <div className="flex items-center justify-between">
            <div>
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-4 w-40 mt-2" />
            </div>
            <Skeleton className="h-10 w-32" />
          </div>
          {/* KPI skeleton */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          {/* Content skeleton */}
          <div className="grid lg:grid-cols-3 gap-6">
            <Skeleton className="h-64 lg:col-span-2 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Premium Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center border border-primary/10">
              <LayoutDashboard className="w-6 h-6 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">Cockpit de pilotage</h1>
                <Badge variant="outline" className="text-xs font-medium">
                  <Sparkles className="w-3 h-3 mr-1" />
                  Live
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Vue d'ensemble et actions prioritaires
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.location.reload()}
              className="gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Actualiser
            </Button>
            <Button 
              size="sm"
              onClick={() => navigate("/admin/utilisateurs")}
              className="gap-2"
            >
              <Users className="w-4 h-4" />
              Voir les apprenants
            </Button>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* KPI Cards Premium */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-full -mr-10 -mt-10" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Apprenants actifs</p>
                  <p className="text-3xl font-bold mt-1">{activeStudents}</p>
                  <p className="text-xs text-muted-foreground mt-1">sur {totalStudents} inscrits</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-20 h-20 bg-success/5 rounded-full -mr-10 -mt-10" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Progression moy.</p>
                  <p className="text-3xl font-bold mt-1">{avgProgress !== null ? `${avgProgress}%` : "—"}</p>
                  <div className="mt-2">
                    <Progress value={avgProgress ?? 0} className="h-1.5 w-20" />
                  </div>
                </div>
                <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80">
            <div className="absolute top-0 right-0 w-20 h-20 bg-secondary/5 rounded-full -mr-10 -mt-10" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Taux engagement</p>
                  <p className="text-3xl font-bold mt-1">{engagementRate !== null ? `${engagementRate}%` : "—"}</p>
                  <p className="text-xs text-muted-foreground mt-1">7 derniers jours</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-secondary/10 flex items-center justify-center">
                  <Award className="w-5 h-5 text-secondary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-0 shadow-md bg-gradient-to-br from-card to-card/80 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => navigate("/formateur/corrections")}>
            <div className="absolute top-0 right-0 w-20 h-20 bg-warning/5 rounded-full -mr-10 -mt-10" />
            <CardContent className="pt-5 pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Corrections</p>
                  <p className="text-3xl font-bold mt-1">{pendingCorrections}</p>
                  <p className="text-xs text-muted-foreground mt-1">en attente</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                  <ClipboardCheck className="w-5 h-5 text-warning" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Actions prioritaires + Relances - 2 colonnes */}
        <div className="grid lg:grid-cols-2 gap-6">
          <AdminActionsCard />
          <RemindersCard />
        </div>

        {/* Raccourcis rapides */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: FileText, label: "Documents", route: "/admin/documents", color: "primary" },
            { icon: GraduationCap, label: "Parcours", route: "/admin/modules", color: "success" },
            { icon: Calendar, label: "Sessions", route: "/admin/sessions", color: "secondary" },
            { icon: Users, label: "Promotions", route: "/admin/promotions", color: "warning" },
          ].map((item) => (
            <Button
              key={item.route}
              variant="outline"
              className="h-auto py-4 flex flex-col items-center gap-2 hover:bg-muted/50 transition-colors"
              onClick={() => navigate(item.route)}
            >
              <div className={`w-10 h-10 rounded-xl bg-${item.color}/10 flex items-center justify-center`}>
                <item.icon className={`w-5 h-5 text-${item.color}`} />
              </div>
              <span className="text-sm font-medium">{item.label}</span>
            </Button>
          ))}
        </div>

        {/* Promotions + Formateurs - 2 colonnes */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Promotions actives */}
          <Card className="border-0 shadow-md">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <GraduationCap className="w-4 h-4 text-primary" />
                </div>
                <CardTitle className="text-base font-semibold">Promotions actives</CardTitle>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/admin/promotions")} className="text-xs">
                Tout voir <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {cohorts.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-3">
                    <GraduationCap className="w-6 h-6 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">Aucune promotion</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Créez votre première promotion</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate("/admin/promotions")}>
                    Créer une promotion
                  </Button>
                </div>
              ) : (
                cohorts.slice(0, 3).map((promo, i) => (
                  <div key={i} className="p-4 bg-muted/30 rounded-xl space-y-3 hover:bg-muted/50 transition-colors cursor-pointer"
                       onClick={() => navigate("/admin/promotions")}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{promo.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {promo.students} apprenant{promo.students > 1 ? "s" : ""} · {promo.formation_type.toUpperCase()}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {promo.progress}%
                      </Badge>
                    </div>
                    <Progress value={promo.progress} className="h-1.5" />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Formateurs */}
          <Card className="border-0 shadow-md">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Users className="w-4 h-4 text-secondary" />
                </div>
                <CardTitle className="text-base font-semibold">Équipe pédagogique</CardTitle>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/admin/utilisateurs")} className="text-xs">
                Tout voir <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {trainers.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-3">
                    <Users className="w-6 h-6 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">Aucun formateur</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Invitez votre équipe pédagogique</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => navigate("/admin/utilisateurs")}>
                    Inviter un formateur
                  </Button>
                </div>
              ) : (
                trainers.slice(0, 4).map((f, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted/30 rounded-xl hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center text-sm font-bold text-primary">
                        {f.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{f.name}</p>
                        <p className="text-xs text-muted-foreground">{f.corrections} correction{f.corrections > 1 ? "s" : ""}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs font-semibold">
                      {f.avgGrade !== null ? `${f.avgGrade}/20` : "—"}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
