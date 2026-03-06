import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Award, TrendingUp, Users, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { downloadCSV } from "@/lib/exports";
import { useOrgId } from "@/hooks/useOrgId";

interface FormationStat {
  name: string;
  type: string;
  studentCount: number;
  avgProgress: number;
  successRate: number | null;
}

export default function AdminStats() {
  const { orgId, loading: orgLoading } = useOrgId();
  const [loading, setLoading] = useState(true);
  const [formationStats, setFormationStats] = useState<FormationStat[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);

  useEffect(() => {
    if (orgLoading || !orgId) return;

    const fetchStats = async () => {
      // Get org members
      const { data: orgMembers } = await supabase
        .from("organization_members")
        .select("user_id")
        .eq("org_id", orgId);
      const memberIds = (orgMembers ?? []).map((m) => m.user_id);

      if (memberIds.length === 0) {
        setLoading(false);
        return;
      }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "apprenant")
        .in("user_id", memberIds);
      const apprenantIds = (roles ?? []).map((r) => r.user_id);

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, formation_type, is_active")
        .in("user_id", apprenantIds.length > 0 ? apprenantIds : ["none"]);

      const { data: courses } = await supabase.from("courses").select("id, formation_type").eq("org_id", orgId);
      const { data: progressData } = await supabase.from("course_progress").select("user_id, course_id, completed").in("user_id", memberIds);
      const { data: attempts } = await supabase.from("qcm_attempts").select("user_id, score, completed_at, exam_id").not("completed_at", "is", null).in("user_id", memberIds);
      const { data: exams } = await supabase.from("qcm_exams").select("id, formation_type");

      const examFormation = new Map((exams ?? []).map((e) => [e.id, e.formation_type]));

      const formations = ["vtc", "taxi", "vmdtr"];
      const labels: Record<string, string> = { vtc: "VTC", taxi: "Taxi", vmdtr: "VMDTR" };

      const stats: FormationStat[] = formations.map((ft) => {
        const students = (profiles ?? []).filter((p) => p.formation_type === ft && p.is_active);
        const studentIds = new Set(students.map((s) => s.user_id));
        const ftCourses = (courses ?? []).filter((c) => c.formation_type === ft);
        const totalCourses = ftCourses.length || 1;
        const ftCourseIds = new Set(ftCourses.map((c) => c.id));

        let totalProgress = 0;
        studentIds.forEach((sid) => {
          const completed = (progressData ?? []).filter((p) => p.user_id === sid && p.completed && ftCourseIds.has(p.course_id)).length;
          totalProgress += (completed / totalCourses) * 100;
        });
        const avgProgress = studentIds.size > 0 ? Math.round(totalProgress / studentIds.size) : 0;

        const ftAttempts = (attempts ?? []).filter((a) => examFormation.get(a.exam_id) === ft);
        const successRate = ftAttempts.length > 0
          ? Math.round((ftAttempts.filter((a) => (a.score ?? 0) >= 70).length / ftAttempts.length) * 100)
          : null;

        return { name: labels[ft], type: ft, studentCount: students.length, avgProgress, successRate };
      });

      setFormationStats(stats);
      setTotalStudents(apprenantIds.length);
      setLoading(false);
    };
    fetchStats();
  }, [orgId, orgLoading]);

  const handleExportResults = async () => {
    if (!orgId) return;
    const { data: orgMembers } = await supabase
      .from("organization_members")
      .select("user_id")
      .eq("org_id", orgId);
    const memberIds = (orgMembers ?? []).map((m) => m.user_id);

    const { data: attempts } = await supabase
      .from("qcm_attempts")
      .select("user_id, exam_id, score, correct_answers, total_questions, completed_at")
      .not("completed_at", "is", null)
      .in("user_id", memberIds.length > 0 ? memberIds : ["none"]);
    const { data: exams } = await supabase.from("qcm_exams").select("id, title");
    const examMap = new Map((exams ?? []).map((e) => [e.id, e.title]));

    downloadCSV(
      (attempts ?? []).map((a) => ({
        "Examen": examMap.get(a.exam_id) ?? "",
        "Score (%)": a.score ?? "",
        "Bonnes réponses": a.correct_answers ?? "",
        "Total questions": a.total_questions ?? "",
        "Date": a.completed_at ?? "",
      })),
      "resultats-qcm"
    );
  };

  if (loading || orgLoading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-48" />)}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Statistiques</h1>
            <p className="text-muted-foreground">Indicateurs clés de performance</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportResults}>
            <Download className="w-4 h-4 mr-2" />Export résultats QCM
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="w-4 h-4 text-success" />
                Taux de réussite par formation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formationStats.map((f, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{f.name}</span>
                    <span className="text-muted-foreground">{f.successRate !== null ? `${f.successRate}%` : "N/A"}</span>
                  </div>
                  <Progress value={f.successRate ?? 0} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-secondary" />
                Progression moyenne par formation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formationStats.map((f, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{f.name}</span>
                    <span className="text-muted-foreground">{f.avgProgress}%</span>
                  </div>
                  <Progress value={f.avgProgress} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Répartition des apprenants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {formationStats.map((f, i) => (
                  <div key={i} className="text-center p-4 bg-muted rounded-lg">
                    <p className="text-2xl font-bold">{f.studentCount}</p>
                    <p className="text-sm text-muted-foreground">{f.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {totalStudents > 0 ? `${Math.round((f.studentCount / totalStudents) * 100)}%` : "0%"}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
