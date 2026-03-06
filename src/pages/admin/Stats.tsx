import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Award, TrendingUp, Users, Download, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { downloadCSV } from "@/lib/exports";
import { useOrgId } from "@/hooks/useOrgId";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface FormationStat {
  name: string;
  formationId: string;
  studentCount: number;
  avgProgress: number;
}

export default function AdminStats() {
  const { orgId, loading: orgLoading } = useOrgId();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formationStats, setFormationStats] = useState<FormationStat[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);

  useEffect(() => {
    if (orgLoading || !orgId) return;

    const fetchStats = async () => {
      try {
        // Get formations for this org
        const { data: formations, error: fErr } = await supabase
          .from("formations")
          .select("id, name, code")
          .eq("org_id", orgId)
          .eq("is_active", true);
        if (fErr) throw fErr;

        // Get enrollments for this org
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("id, user_id, formation_id")
          .eq("org_id", orgId)
          .eq("status", "active");

        // Get module_progress for this org
        const { data: modProgress } = await supabase
          .from("module_progress")
          .select("enrollment_id, progress_percent")
          .eq("org_id", orgId);

        const enrollmentList = enrollments ?? [];
        const uniqueStudents = new Set(enrollmentList.map((e) => e.user_id));
        setTotalStudents(uniqueStudents.size);

        const stats: FormationStat[] = (formations ?? []).map((f) => {
          const formEnrollments = enrollmentList.filter((e) => e.formation_id === f.id);
          const studentCount = new Set(formEnrollments.map((e) => e.user_id)).size;
          const enrollmentIds = new Set(formEnrollments.map((e) => e.id));

          // Avg progress from module_progress
          const relevantProgress = (modProgress ?? []).filter((mp) => enrollmentIds.has(mp.enrollment_id));
          const avgProgress = relevantProgress.length > 0
            ? Math.round(relevantProgress.reduce((s, p) => s + (p.progress_percent ?? 0), 0) / relevantProgress.length)
            : 0;

          return { name: f.name, formationId: f.id, studentCount, avgProgress };
        });

        setFormationStats(stats);
        setLoading(false);
      } catch (err: any) {
        console.error("Stats fetch error:", err);
        setError(err.message || "Erreur lors du chargement");
        setLoading(false);
      }
    };
    fetchStats();
  }, [orgId, orgLoading]);

  const handleExportResults = async () => {
    if (!orgId) return;
    const { data: orgMembers } = await supabase
      .from("organization_members").select("user_id").eq("org_id", orgId);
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

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-secondary" />
                Progression moyenne par formation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formationStats.length === 0 ? (
                <p className="text-sm text-muted-foreground">Aucune formation configurée</p>
              ) : (
                formationStats.map((f, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{f.name}</span>
                      <span className="text-muted-foreground">{f.avgProgress}%</span>
                    </div>
                    <Progress value={f.avgProgress} className="h-2" />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Répartition des apprenants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4">
                {formationStats.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune formation configurée</p>
                ) : (
                  formationStats.map((f, i) => (
                    <div key={i} className="text-center p-4 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{f.studentCount}</p>
                      <p className="text-sm text-muted-foreground">{f.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {totalStudents > 0 ? `${Math.round((f.studentCount / totalStudents) * 100)}%` : "0%"}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
