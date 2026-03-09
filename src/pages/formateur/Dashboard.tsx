import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ClipboardCheck, AlertTriangle, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StudentSummary {
  name: string;
  progress: number;
  niveau: "vert" | "orange" | "rouge";
  lastSeen: string;
}

export default function FormateurDashboard() {
  const [activeCount, setActiveCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [avgGrade, setAvgGrade] = useState<number | null>(null);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [recentStudents, setRecentStudents] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch all apprenant profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, first_name, last_name, is_active, updated_at");

      // Fetch all apprenant role user_ids
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "apprenant");

      const apprenantIds = new Set((roles ?? []).map((r) => r.user_id));
      const apprenantProfiles = (profiles ?? []).filter((p) => apprenantIds.has(p.user_id));

      // Active count
      const active = apprenantProfiles.filter((p) => p.is_active);
      setActiveCount(active.length);

      // Inactivity alerts: last updated > 7 days ago
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const inactive = apprenantProfiles.filter(
        (p) => new Date(p.updated_at) < sevenDaysAgo
      );
      setInactiveCount(inactive.length);

      // Pending corrections
      const { count } = await supabase
        .from("exercise_submissions")
        .select("id", { count: "exact", head: true })
        .eq("status", "en_attente");
      setPendingCount(count ?? 0);

      // Average grade from graded submissions
      const { data: graded } = await supabase
        .from("exercise_submissions")
        .select("grade")
        .not("grade", "is", null);
      if (graded && graded.length > 0) {
        const avg = graded.reduce((sum, s) => sum + (s.grade ?? 0), 0) / graded.length;
        setAvgGrade(Math.round(avg * 10) / 10);
      }

      // Module progress per student (canonical model)
      const { data: moduleProgress } = await supabase
        .from("module_progress")
        .select("enrollment_id, progress_percent, enrollment:enrollments(user_id)");

      // Aggregate average progress_percent per user
      const progressMap = new Map<string, { total: number; count: number }>();
      (moduleProgress ?? []).forEach((mp: any) => {
        const uid = mp.enrollment?.user_id;
        if (!uid) return;
        const existing = progressMap.get(uid) ?? { total: 0, count: 0 };
        existing.total += mp.progress_percent ?? 0;
        existing.count += 1;
        progressMap.set(uid, existing);
      });

      // Build recent students
      const students: StudentSummary[] = apprenantProfiles
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, 5)
        .map((p) => {
          const completed = progressMap.get(p.user_id) ?? 0;
          const pct = Math.round((completed / totalCourses) * 100);
          const updatedAt = new Date(p.updated_at);
          const now = new Date();
          const diffDays = Math.floor((now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24));
          const lastSeen =
            diffDays === 0 ? "Aujourd'hui" : diffDays === 1 ? "Hier" : `Il y a ${diffDays} jours`;

          return {
            name: `${p.first_name} ${p.last_name}`.trim() || "Sans nom",
            progress: pct,
            niveau: pct >= 70 ? "vert" : pct >= 40 ? "orange" : "rouge",
            lastSeen,
          };
        });

      setRecentStudents(students);
      setLoading(false);
    };

    fetchData();
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Espace Formateur</h1>
          <p className="text-muted-foreground">Vue d'ensemble de votre promotion</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{loading ? "–" : activeCount}</p>
                  <p className="text-xs text-muted-foreground">Élèves actifs</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <ClipboardCheck className="w-5 h-5 text-secondary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{loading ? "–" : pendingCount}</p>
                  <p className="text-xs text-muted-foreground">À corriger</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-warning" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{loading ? "–" : inactiveCount}</p>
                  <p className="text-xs text-muted-foreground">Alertes inactivité</p>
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
                  <p className="text-2xl font-bold">{loading ? "–" : avgGrade ?? "N/A"}</p>
                  <p className="text-xs text-muted-foreground">Moyenne promo</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Apprenants récents</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Chargement...</p>
            ) : recentStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun apprenant trouvé</p>
            ) : (
              <div className="space-y-2">
                {recentStudents.map((student, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                        {student.name.split(" ").map((n) => n[0]).join("")}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{student.name}</p>
                        <p className="text-xs text-muted-foreground">{student.lastSeen}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{student.progress}%</span>
                      <Badge
                        className={
                          student.niveau === "vert"
                            ? "bg-success text-success-foreground"
                            : student.niveau === "orange"
                            ? "bg-warning text-warning-foreground"
                            : "bg-destructive text-destructive-foreground"
                        }
                      >
                        {student.niveau === "vert" ? "Prêt" : student.niveau === "orange" ? "En cours" : "À risque"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
