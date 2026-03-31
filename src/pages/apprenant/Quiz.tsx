import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, PlayCircle, Lock, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import RevisionPlan from "@/components/apprenant/RevisionPlan";
import { EmptyState } from "@/components/ui/empty-state";
import { useNavigate } from "react-router-dom";
import QcmPlayer from "@/components/apprenant/QcmPlayer";
import type { QcmQuestion, AnswersMap } from "@/types/qcm";

interface QuizRow {
  id: string; title: string; module_code: string;
  module_title: string; is_published: boolean;
  pass_score: number; max_attempts: number;
  question_count: number; best_score: number | null; attempt_count: number;
}

type State = "list" | "playing" | "result";

export default function ApprenantQuiz() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [state, setState] = useState<State>("list");

  const [activeQuiz, setActiveQuiz] = useState<QuizRow | null>(null);
  const [questions, setQuestions] = useState<QcmQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [finalAnswers, setFinalAnswers] = useState<AnswersMap>({});
  const [correctCount, setCorrectCount] = useState(0);

  // ── Load quiz list ────────────────────────────────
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

      const { data: enrollment } = await supabase.from("enrollments").select("formation_id, org_id").eq("id", eid).single();
      if (!enrollment) { setLoading(false); return; }

      const { data: fms } = await supabase.from("formation_modules").select("module_id, modules!formation_modules_module_id_fkey(id, code, title)").eq("formation_id", enrollment.formation_id);
      const moduleMap = new Map<string, { code: string; title: string }>();
      for (const fm of fms ?? []) {
        const m = fm.modules;
        if (m) moduleMap.set(m.id, { code: m.code, title: m.title });
      }
      const moduleIds = Array.from(moduleMap.keys());
      if (!moduleIds.length) { setLoading(false); return; }

      const { data: quizData } = await supabase.from("qcm_quizzes")
        .select("id, title, module_id, is_published, pass_score, max_attempts")
        .eq("is_published", true)
        .in("module_id", moduleIds);

      const quizIds = (quizData ?? []).map(q => q.id);
      const { data: qCount } = quizIds.length
        ? await supabase.from("qcm_questions").select("quiz_id").in("quiz_id", quizIds)
        : { data: [] as { quiz_id: string | null }[] };
      const countMap = new Map<string, number>();
      for (const q of qCount ?? []) {
        if (q.quiz_id) countMap.set(q.quiz_id, (countMap.get(q.quiz_id) ?? 0) + 1);
      }

      // qcm_attempts.exam_id stores quiz IDs (by design via start_qcm_attempt RPC)
      const { data: attempts } = await supabase.from("qcm_attempts").select("exam_id, score, completed_at").eq("user_id", user.id).not("completed_at", "is", null);

      const list: QuizRow[] = (quizData ?? []).map(q => {
        const mod = moduleMap.get(q.module_id);
        const userAttempts = (attempts ?? []).filter((a) => a.exam_id === q.id);
        const scores = userAttempts.map(a => a.score).filter((s): s is number => s !== null);
        return {
          id: q.id, title: q.title, module_code: mod?.code ?? "", module_title: mod?.title ?? "",
          is_published: q.is_published, pass_score: q.pass_score, max_attempts: q.max_attempts,
          question_count: countMap.get(q.id) ?? 0,
          best_score: scores.length > 0 ? Math.max(...scores) : null,
          attempt_count: userAttempts.length,
        };
      });
      setQuizzes(list);
      setLoading(false);
    };
    load();
  }, [user]);

  // ── Start quiz: load questions + RPC ──────────────
  const startQuiz = async (quiz: QuizRow) => {
    setActiveQuiz(quiz);
    setFinalScore(null); setFinalAnswers({}); setCorrectCount(0);

    const { data: qData } = await supabase.from("qcm_questions").select("id, prompt, question, explanation").eq("quiz_id", quiz.id).eq("status", "published");
    if (!qData?.length) { toast.error("Aucune question disponible"); return; }

    const shuffled = qData.sort(() => Math.random() - 0.5);
    const questionIds = shuffled.map(q => q.id);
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

    const qs: QcmQuestion[] = shuffled.map(q => {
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
      const { data: attId, error } = await supabase.rpc("start_qcm_attempt", { p_quiz_id: quiz.id });
      if (error) { toast.error(error.message); return; }
      setAttemptId(attId);
      setState("playing");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erreur lors du démarrage du quiz";
      toast.error(message);
    }
  };

  // ── Submit handler — server-side grading via RPC ──
  const handleSubmit = async (answers: AnswersMap) => {
    if (!attemptId) return;

    // 1. Convert answers to the format expected by grade_qcm_attempt RPC:
    //    { "question_id": ["choice_id_1", "choice_id_2"] }
    const answersPayload: Record<string, string[]> = {};
    for (const q of questions) {
      answersPayload[q.id] = answers[q.id] ?? [];
    }

    // 2. Save answers to the attempt row first
    await supabase.from("qcm_attempts").update({
      answers: answersPayload,
    }).eq("id", attemptId);

    // 3. Call server-side grading RPC
    const { data: gradeResult, error: gradeError } = await supabase.rpc("grade_qcm_attempt", { p_attempt_id: attemptId });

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
  };

  if (loading) return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  const passed = finalScore !== null && finalScore >= (activeQuiz?.pass_score ?? 70);

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Brain className="w-6 h-6 text-primary" /> Quiz</h1>
          <p className="text-muted-foreground text-sm">Testez vos connaissances par module</p>
        </div>

        {/* ── List ── */}
        {state === "list" && (
          <div className="space-y-3">
            {quizzes.length === 0 ? (
              <EmptyState
                icon={<Brain className="w-7 h-7 text-muted-foreground" />}
                title="Aucun quiz disponible"
                description="Les quiz apparaîtront ici dès que votre formateur les aura publiés pour votre formation."
                actionLabel="Voir mes modules"
                onAction={() => navigate("/apprenant/modules")}
                actionVariant="outline"
              />
            ) : quizzes.map(quiz => {
              const canAttempt = quiz.attempt_count < quiz.max_attempts;
              const quizPassed = quiz.best_score !== null && quiz.best_score >= quiz.pass_score;
              return (
                <Card key={quiz.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge variant="outline" className="text-[10px]">{quiz.module_code}</Badge>
                          <h3 className="font-medium text-sm">{quiz.title}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground">{quiz.question_count} questions • Score min: {quiz.pass_score}%</p>
                        {quiz.best_score !== null && (
                          <div className="flex items-center gap-2 mt-2">
                            <Progress value={quiz.best_score} className="h-1.5 flex-1 max-w-[120px]" />
                            <span className={`text-xs font-medium ${quizPassed ? "text-primary" : "text-muted-foreground"}`}>{quiz.best_score}%</span>
                            <span className="text-xs text-muted-foreground">({quiz.attempt_count}/{quiz.max_attempts} tentatives)</span>
                          </div>
                        )}
                      </div>
                      <Button size="sm" disabled={!canAttempt || quiz.question_count === 0} onClick={() => startQuiz(quiz)}>
                        {canAttempt ? <><PlayCircle className="w-4 h-4 mr-1" /> Lancer</> : <><Lock className="w-4 h-4 mr-1" /> Max atteint</>}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── Playing ── */}
        {state === "playing" && questions.length > 0 && (
          <QcmPlayer
            questions={questions}
            mode="take"
            onSubmit={handleSubmit}
            onBack={() => setState("list")}
            autoSaveKey={attemptId ? `qcm-quiz-${attemptId}` : undefined}
            passScore={activeQuiz?.pass_score}
            label="Quiz"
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
                passScore={activeQuiz?.pass_score ?? 70}
                questions={questions.map((q) => {
                  const a = new Set(finalAnswers[q.id] ?? []);
                  const c = new Set(q.correct_choice_ids ?? []);
                  const isCorrect = a.size === c.size && [...a].every(id => c.has(id));
                  return { id: q.id, prompt: q.prompt, correct: isCorrect, explanation: q.explanation, module_code: activeQuiz?.module_code };
                })}
                attemptId={attemptId}
                type="quiz"
                onStartRemediation={() => { toast.success("Quiz de remédiation créé !"); setState("list"); }}
                onBack={() => setState("list")}
              />
            )}

            {passed && (
              <Button variant="outline" className="w-full" onClick={() => setState("list")}>
                <RotateCcw className="w-4 h-4 mr-1" /> Retour aux quiz
              </Button>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}