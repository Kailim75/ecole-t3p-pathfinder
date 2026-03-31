import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Clock, Trophy, PlayCircle, Lock, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import RevisionPlan from "@/components/apprenant/RevisionPlan";
import { EmptyState } from "@/components/ui/empty-state";
import QcmPlayer from "@/components/apprenant/QcmPlayer";
import type { QcmQuestion, AnswersMap } from "@/types/qcm";
import type { Json } from "@/integrations/supabase/types";

interface ExamRow {
  id: string; title: string; formation_name: string;
  duration_min: number; question_count: number;
  pass_score: number; max_attempts: number;
  best_score: number | null; attempt_count: number;
}

type State = "list" | "playing" | "result";

export default function ApprenantExamens() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<State>("list");

  const [activeExam, setActiveExam] = useState<ExamRow | null>(null);
  const [questions, setQuestions] = useState<QcmQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [finalAnswers, setFinalAnswers] = useState<AnswersMap>({});
  const [correctCount, setCorrectCount] = useState(0);

  // ── Load exam list ────────────────────────────────
  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user.id).maybeSingle();
      let eid = ctx?.active_enrollment_id;
      if (!eid) {
        const { data: fb } = await supabase.from("enrollments").select("id").eq("user_id", user.id).eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle();
        eid = fb?.id;
      }
      if (!eid) { setLoading(false); return; }

      const { data: enrollment } = await supabase.from("enrollments").select("formation_id, org_id, formations(name)").eq("id", eid).single();
      if (!enrollment) { setLoading(false); return; }
      const formationName = enrollment.formations?.name ?? "";

      const { data: examData } = await supabase.from("exams").select("id, title, duration_min, question_count, pass_score, max_attempts, is_published").eq("formation_id", enrollment.formation_id).eq("is_published", true);

      const examIds = (examData ?? []).map(e => e.id);
      const { data: attData } = examIds.length
        ? await supabase.from("exam_attempts").select("exam_id, score, finished_at").eq("user_id", user.id).not("finished_at", "is", null)
        : { data: [] as { exam_id: string; score: number | null; finished_at: string | null }[] };

      const list: ExamRow[] = (examData ?? []).map(e => {
        const userAtts = (attData ?? []).filter(a => a.exam_id === e.id);
        const scores = userAtts.map(a => a.score).filter((s): s is number => s !== null);
        return {
          id: e.id, title: e.title, formation_name: formationName,
          duration_min: e.duration_min, question_count: e.question_count,
          pass_score: e.pass_score, max_attempts: e.max_attempts,
          best_score: scores.length ? Math.max(...scores) : null,
          attempt_count: userAtts.length,
        };
      });
      setExams(list);
      setLoading(false);
    };
    load();
  }, [user]);

  // ── Start exam: load questions + RPC ──────────────
  const startExam = async (exam: ExamRow) => {
    setActiveExam(exam);
    setFinalScore(null); setFinalAnswers({}); setCorrectCount(0);

    const { data: sets } = await supabase.from("exam_question_sets").select("question_id, order_index").eq("exam_id", exam.id).order("order_index");
    if (!sets?.length) { toast.error("Aucune question dans cet examen"); return; }

    const questionIds = sets.map(s => s.question_id);
    const { data: qData } = await supabase.from("qcm_questions").select("id, prompt, question, explanation").in("id", questionIds);
    const { data: choicesData } = await supabase.from("qcm_choices")
      .select("id, question_id, label, is_correct, order_index")
      .in("question_id", questionIds)
      .order("order_index");

    const choicesByQ = new Map<string, { id: string; label: string; is_correct: boolean }[]>();
    for (const c of choicesData ?? []) {
      const list = choicesByQ.get(c.question_id) || [];
      list.push({ id: c.id, label: c.label, is_correct: c.is_correct });
      choicesByQ.set(c.question_id, list);
    }

    const orderMap = new Map(sets.map((s, i: number) => [s.question_id, i]));
    const qs: QcmQuestion[] = (qData ?? []).sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)).map(q => {
      const raw = choicesByQ.get(q.id) ?? [];
      const correctIds = raw.filter(c => c.is_correct).map(c => c.id);
      return {
        id: q.id,
        prompt: q.prompt || q.question,
        explanation: q.explanation,
        choices: raw.map(c => ({ id: c.id, label: c.label })),
        max_correct: (correctIds.length === 2 ? 2 : 1) as 1 | 2,
        correct_choice_ids: correctIds,
      };
    });
    setQuestions(qs);

    try {
      const { data: attId, error } = await supabase.rpc("start_exam_attempt", { p_exam_id: exam.id });
      if (error) { toast.error(error.message); return; }
      setAttemptId(attId);
      setState("playing");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erreur lors du démarrage de l'examen";
      toast.error(message);
    }
  };

  // ── Submit handler — server-side grading via grade_exam_attempt RPC ──
  const handleSubmit = async (answers: AnswersMap) => {
    if (!attemptId) return;

    // 1. Build answers payload
    const answersPayload: Record<string, string[]> = {};
    for (const q of questions) {
      answersPayload[q.id] = answers[q.id] ?? [];
    }

    // 2. Save answers to the attempt row
    await supabase.from("exam_attempts").update({
      answers: answersPayload as unknown as Json,
    }).eq("id", attemptId);

    // 3. Call server-side grading RPC (authoritative score)
    const { data: gradeResult, error: gradeError } = await supabase.rpc("grade_exam_attempt", { p_attempt_id: attemptId });

    if (gradeError) {
      toast.error("Erreur lors de la correction : " + gradeError.message);
      return;
    }

    const result = gradeResult as { score: number; correct: number; total: number; details: unknown[] } | null;
    const score = result?.score ?? 0;
    const correct = result?.correct ?? 0;

    setFinalScore(score);
    setFinalAnswers(answers);
    setCorrectCount(correct);
    setState("result");

    // Auto-check certificate eligibility if passed
    if (score >= (activeExam?.pass_score ?? 70)) {
      try {
        const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user!.id).maybeSingle();
        const eid = ctx?.active_enrollment_id;
        if (eid) {
          const { data: certResult } = await supabase.rpc("check_and_issue_certificate", { p_enrollment_id: eid });
          const r = certResult as Record<string, unknown> | null;
          if (r?.issued) {
            toast.success(`🎓 Certificat ${r.certificate_number} délivré ! Consultez vos certificats.`);
          }
        }
      } catch { /* certificate check is best-effort */ }
    }
  };

  if (loading) return <AppLayout><div className="space-y-6 pb-20 md:pb-0"><Skeleton className="h-8 w-48" />{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div></AppLayout>;

  const passed = finalScore !== null && finalScore >= (activeExam?.pass_score ?? 70);

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold">Examens blancs</h1>
          <p className="text-muted-foreground">Entraînez-vous dans les conditions de l'examen</p>
        </div>

        {/* ── List ── */}
        {state === "list" && (
          exams.length === 0 ? (
            <EmptyState
              icon={<Brain className="w-7 h-7 text-muted-foreground" />}
              title="Aucun examen blanc disponible"
              description="Les examens blancs apparaîtront ici une fois publiés par votre formateur. Continuez vos modules en attendant !"
              actionLabel="Voir mes modules"
              onAction={() => navigate("/apprenant/modules")}
              actionVariant="outline"
            />
          ) : (
            <div className="space-y-4">
              {exams.map((exam) => {
                const canAttempt = exam.attempt_count < exam.max_attempts;
                const examPassed = exam.best_score !== null && exam.best_score >= exam.pass_score;
                return (
                  <Card key={exam.id} className="hover:border-primary/50 transition-colors">
                    <CardContent className="pt-5 pb-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-medium flex items-center gap-2"><Brain className="w-4 h-4 text-primary" />{exam.title}</h3>
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            <span>{exam.question_count} questions</span>
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{exam.duration_min} min</span>
                            <span>Score min: {exam.pass_score}%</span>
                          </div>
                        </div>
                        <Button size="sm" disabled={!canAttempt} onClick={() => startExam(exam)}>
                          {canAttempt ? <><PlayCircle className="w-4 h-4 mr-1" /> Commencer</> : <><Lock className="w-4 h-4 mr-1" /> Max atteint</>}
                        </Button>
                      </div>
                      {exam.best_score !== null && (
                        <div className="mt-3 p-3 bg-muted rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-muted-foreground">Meilleur score</span>
                            <div className="flex items-center gap-2"><Trophy className="w-4 h-4 text-primary" /><span className="font-bold">{exam.best_score}%</span></div>
                          </div>
                          <Progress value={exam.best_score} className="h-2" />
                          <p className="text-xs text-muted-foreground mt-2">{exam.attempt_count}/{exam.max_attempts} tentatives</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )
        )}

        {/* ── Playing ── */}
        {state === "playing" && questions.length > 0 && (
          <QcmPlayer
            questions={questions}
            mode={finalScore !== null ? "review" : "take"}
            initialAnswers={finalScore !== null ? finalAnswers : undefined}
            onSubmit={handleSubmit}
            onBack={() => setState(finalScore !== null ? "result" : "list")}
            autoSaveKey={attemptId ? `qcm-exam-${attemptId}` : undefined}
            passScore={activeExam?.pass_score}
            label="Examen"
          />
        )}

        {/* ── Result ── */}
        {state === "result" && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 text-center space-y-4">
                <div className={`text-5xl font-bold ${passed ? "text-primary" : "text-destructive"}`}>{finalScore}%</div>
                <p className="text-muted-foreground">{correctCount} bonne{correctCount > 1 ? "s" : ""} réponse{correctCount > 1 ? "s" : ""} sur {questions.length}</p>
                <Progress value={finalScore ?? 0} className="h-3" />
                {passed ? <Badge className="bg-primary text-primary-foreground">Réussi ✓</Badge> : <Badge variant="destructive">À retravailler</Badge>}
              </CardContent>
            </Card>

            {/* Review mode */}
            <Button variant="outline" className="w-full" onClick={() => setState("playing")}>
              📝 Revoir le corrigé
            </Button>

            {/* Revision plan for failed */}
            {!passed && attemptId && (
              <RevisionPlan
                score={finalScore ?? 0}
                passScore={activeExam?.pass_score ?? 70}
                questions={questions.map((q) => {
                  const a = new Set(finalAnswers[q.id] ?? []);
                  const c = new Set(q.correct_choice_ids ?? []);
                  const isCorrect = a.size === c.size && [...a].every(id => c.has(id));
                  return { id: q.id, prompt: q.prompt, correct: isCorrect, explanation: q.explanation };
                })}
                attemptId={attemptId}
                type="exam"
                onBack={() => setState("list")}
              />
            )}

            {passed && (
              <Button variant="outline" className="w-full" onClick={() => setState("list")}>
                <RotateCcw className="w-4 h-4 mr-1" /> Retour aux examens
              </Button>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}