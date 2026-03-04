import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Clock, Trophy, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface ExamRow {
  id: string;
  title: string;
  description: string | null;
  duration: number;
  questionCount: number;
  lastScore: number | null;
  attempts: number;
}

export default function ApprenantExamens() {
  const { user } = useAuth();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      // Get user formation
      const { data: profile } = await supabase
        .from("profiles")
        .select("formation_type")
        .eq("user_id", user.id)
        .single();

      const ft = profile?.formation_type ?? "vtc";

      const { data: examsData } = await supabase
        .from("qcm_exams")
        .select("id, title, description, duration_minutes, formation_type")
        .eq("formation_type", ft);

      // Count questions per exam
      const { data: questions } = await supabase
        .from("qcm_questions")
        .select("exam_id");

      const qCountMap = new Map<string, number>();
      (questions ?? []).forEach((q) => qCountMap.set(q.exam_id, (qCountMap.get(q.exam_id) ?? 0) + 1));

      // User attempts
      const { data: attempts } = await supabase
        .from("qcm_attempts")
        .select("exam_id, score, completed_at")
        .eq("user_id", user.id)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false });

      const attemptsByExam = new Map<string, { count: number; lastScore: number | null }>();
      (attempts ?? []).forEach((a) => {
        const existing = attemptsByExam.get(a.exam_id);
        if (!existing) {
          attemptsByExam.set(a.exam_id, { count: 1, lastScore: a.score });
        } else {
          existing.count++;
        }
      });

      const list: ExamRow[] = (examsData ?? []).map((e) => {
        const att = attemptsByExam.get(e.id);
        return {
          id: e.id,
          title: e.title,
          description: e.description,
          duration: e.duration_minutes,
          questionCount: qCountMap.get(e.id) ?? 0,
          lastScore: att?.lastScore ?? null,
          attempts: att?.count ?? 0,
        };
      });

      setExams(list);
      setLoading(false);
    };
    fetch();
  }, [user]);

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Examens blancs</h1>
          <p className="text-muted-foreground">Entraînez-vous avec des QCM chronométrés</p>
        </div>

        {exams.length === 0 ? (
          <Card><CardContent className="pt-5 pb-4"><p className="text-sm text-muted-foreground">Aucun examen disponible pour votre formation</p></CardContent></Card>
        ) : (
          <div className="space-y-4">
            {exams.map((exam) => (
              <Card key={exam.id} className="hover:border-primary/50 transition-colors">
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-medium flex items-center gap-2">
                        <Brain className="w-4 h-4 text-primary" />
                        {exam.title}
                      </h3>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span>{exam.questionCount} questions</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {exam.duration} min
                        </span>
                      </div>
                    </div>
                    <Button size="sm" disabled={exam.questionCount === 0}>
                      Commencer <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  </div>

                  {exam.lastScore !== null && (
                    <div className="mt-3 p-3 bg-muted rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-muted-foreground">Dernier score</span>
                        <div className="flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-warning" />
                          <span className="font-bold">{exam.lastScore}%</span>
                        </div>
                      </div>
                      <Progress value={exam.lastScore} className="h-2" />
                      <p className="text-xs text-muted-foreground mt-2">
                        {exam.attempts} tentative{exam.attempts > 1 ? "s" : ""}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
