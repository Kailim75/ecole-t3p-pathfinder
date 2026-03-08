import { useEffect, useState, useCallback } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, CheckCircle, XCircle, ArrowRight, RotateCcw, PlayCircle, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import RevisionPlan from "@/components/apprenant/RevisionPlan";
import { EmptyState } from "@/components/ui/empty-state";
import { useNavigate } from "react-router-dom";

interface Quiz {
  id: string; title: string; module_code: string;
  module_title: string; is_published: boolean;
  pass_score: number; max_attempts: number;
  question_count: number; best_score: number | null; attempt_count: number;
}

interface Choice { id: string; label: string; is_correct: boolean; order_index: number; }
interface Question { id: string; prompt: string; explanation: string | null; choices: Choice[]; correct_count: number; }

type State = "list" | "playing" | "result";

export default function ApprenantQuiz() {
  const { user } = useAuth();
  const quizNavigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [state, setState] = useState<State>("list");

  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState<{ qId: string; correct: boolean }[]>([]);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);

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

      const { data: fms } = await supabase.from("formation_modules").select("module_id, modules(id, code, title)").eq("formation_id", enrollment.formation_id);
      const moduleMap = new Map<string, { code: string; title: string }>();
      for (const fm of fms ?? []) {
        const m = (fm as any).modules;
        if (m) moduleMap.set(m.id, { code: m.code, title: m.title });
      }
      const moduleIds = Array.from(moduleMap.keys());
      if (!moduleIds.length) { setLoading(false); return; }

      const { data: quizData } = await supabase.from("qcm_quizzes" as any).select("id, title, module_id, is_published, pass_score, max_attempts").eq("is_published", true).in("module_id", moduleIds);

      const quizIds = (quizData ?? []).map((q: any) => q.id);
      const { data: qCount } = quizIds.length ? await supabase.from("qcm_questions").select("quiz_id").in("quiz_id", quizIds) : { data: [] };
      const countMap = new Map<string, number>();
      for (const q of qCount ?? []) {
        const qid = (q as any).quiz_id;
        if (qid) countMap.set(qid, (countMap.get(qid) ?? 0) + 1);
      }

      const { data: attempts } = await supabase.from("qcm_attempts").select("exam_id, score, completed_at").eq("user_id", user.id).not("completed_at", "is", null);

      const list: Quiz[] = (quizData ?? []).map((q: any) => {
        const mod = moduleMap.get(q.module_id);
        const userAttempts = (attempts ?? []).filter((a) => a.exam_id === q.id);
        const scores = userAttempts.map(a => a.score).filter(Boolean) as number[];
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

  const startQuiz = async (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setCurrentIdx(0); setSelectedIds(new Set()); setAnswered(false); setResults([]); setFinalScore(null);

    // Load questions
    const { data: qData } = await supabase.from("qcm_questions").select("id, prompt, question, explanation").eq("quiz_id", quiz.id).eq("status", "active");
    if (!qData?.length) { toast.error("Aucune question disponible"); return; }

    const shuffled = qData.sort(() => Math.random() - 0.5);
    const questionIds = shuffled.map(q => q.id);
    const { data: choicesData } = await supabase.from("qcm_choices" as any).select("id, question_id, label, is_correct, order_index").in("question_id", questionIds).order("order_index");

    const choicesByQ = new Map<string, Choice[]>();
    for (const c of choicesData ?? []) {
      const list = choicesByQ.get((c as any).question_id) || [];
      list.push({ id: (c as any).id, label: (c as any).label, is_correct: (c as any).is_correct, order_index: (c as any).order_index });
      choicesByQ.set((c as any).question_id, list);
    }

    const qs: Question[] = shuffled.map(q => {
      const choices = choicesByQ.get(q.id) ?? [];
      return { id: q.id, prompt: (q as any).prompt || q.question, explanation: q.explanation, choices, correct_count: choices.filter(c => c.is_correct).length };
    });
    setQuestions(qs);

    // Use server-side RPC to enforce max_attempts
    try {
      const { data: attId, error } = await supabase.rpc("start_qcm_attempt", { p_quiz_id: quiz.id });
      if (error) { toast.error(error.message); return; }
      setAttemptId(attId);
      setState("playing");
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors du démarrage du quiz");
    }
  };

  const handleAnswer = () => {
    if (answered || selectedIds.size === 0) return;
    setAnswered(true);
    const q = questions[currentIdx];
    const correctIds = new Set(q.choices.filter(c => c.is_correct).map(c => c.id));
    const isCorrect = selectedIds.size === correctIds.size && [...selectedIds].every(id => correctIds.has(id));
    setResults(prev => [...prev, { qId: q.id, correct: isCorrect }]);
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
      setSelectedIds(new Set());
      setAnswered(false);
    } else {
      finishQuiz();
    }
  };

  const finishQuiz = async () => {
    const correctCount = results.filter(r => r.correct).length;
    const score = Math.round((correctCount / questions.length) * 100);
    setFinalScore(score);
    setState("result");

    if (attemptId) {
      await supabase.from("qcm_attempts").update({
        score, correct_answers: correctCount, total_questions: questions.length,
        completed_at: new Date().toISOString(),
      } as any).eq("id", attemptId);
    }
  };

  const toggleChoice = (choiceId: string, maxSelections: number) => {
    if (answered) return;
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(choiceId)) { next.delete(choiceId); }
      else { if (maxSelections === 1) next.clear(); else if (next.size >= maxSelections) return prev; next.add(choiceId); }
      return next;
    });
  };

  if (loading) return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;

  const correctCount = results.filter(r => r.correct).length;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Brain className="w-6 h-6 text-primary" /> Quiz</h1>
          <p className="text-muted-foreground text-sm">Testez vos connaissances par module</p>
        </div>

        {state === "list" && (
          <div className="space-y-3">
            {quizzes.length === 0 ? (
              <EmptyState
                icon={<Brain className="w-7 h-7 text-muted-foreground" />}
                title="Aucun quiz disponible"
                description="Les quiz apparaîtront ici dès que votre formateur les aura publiés pour votre formation."
                actionLabel="Voir mes modules"
                onAction={() => quizNavigate("/apprenant/modules")}
                actionVariant="outline"
              />
            ) : quizzes.map(quiz => {
              const canAttempt = quiz.attempt_count < quiz.max_attempts;
              const passed = quiz.best_score !== null && quiz.best_score >= quiz.pass_score;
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
                            <span className={`text-xs font-medium ${passed ? "text-primary" : "text-muted-foreground"}`}>{quiz.best_score}%</span>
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

        {state === "playing" && questions.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="outline">Question {currentIdx + 1}/{questions.length}</Badge>
              <span className="text-sm text-muted-foreground">{correctCount}/{results.length} correct</span>
            </div>
            <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />

            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="font-medium text-base leading-relaxed">{questions[currentIdx].prompt}</p>
                {questions[currentIdx].correct_count > 1 && (
                  <p className="text-xs text-muted-foreground">⚡ {questions[currentIdx].correct_count} bonnes réponses attendues</p>
                )}

                <div className="space-y-2">
                  {questions[currentIdx].choices.map((choice) => {
                    const isSelected = selectedIds.has(choice.id);
                    const maxSel = questions[currentIdx].correct_count;
                    let borderClass = "";
                    if (answered) {
                      if (choice.is_correct) borderClass = "border-primary bg-primary/10";
                      else if (isSelected && !choice.is_correct) borderClass = "border-destructive bg-destructive/10";
                    }
                    return (
                      <button key={choice.id} onClick={() => toggleChoice(choice.id, maxSel)} disabled={answered} className={`w-full text-left flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors ${borderClass} ${!answered && isSelected ? "border-primary bg-primary/5" : !answered ? "hover:bg-muted" : ""}`}>
                        {maxSel === 1 ? (
                          <div className={`w-4 h-4 rounded-full border-2 shrink-0 ${isSelected ? "border-primary bg-primary" : "border-muted-foreground"}`} />
                        ) : (
                          <div className={`w-4 h-4 rounded-sm border-2 shrink-0 flex items-center justify-center ${isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"}`}>
                            {isSelected && <CheckCircle className="w-3 h-3" />}
                          </div>
                        )}
                        <span className="flex-1 text-sm">{choice.label}</span>
                        {answered && choice.is_correct && <CheckCircle className="w-4 h-4 shrink-0 text-primary" />}
                        {answered && isSelected && !choice.is_correct && <XCircle className="w-4 h-4 shrink-0 text-destructive" />}
                      </button>
                    );
                  })}
                </div>

                {!answered && <Button className="w-full" onClick={handleAnswer} disabled={selectedIds.size === 0}>Valider</Button>}
                {answered && questions[currentIdx].explanation && (
                  <div className="p-3 rounded-lg bg-accent text-accent-foreground text-sm"><strong>Explication :</strong> {questions[currentIdx].explanation}</div>
                )}
                {answered && (
                  <Button className="w-full" onClick={nextQuestion}>
                    {currentIdx < questions.length - 1 ? <>Suivant <ArrowRight className="w-4 h-4 ml-1" /></> : "Voir les résultats"}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {state === "result" && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 text-center space-y-4">
                <div className={`text-5xl font-bold ${(finalScore ?? 0) >= (activeQuiz?.pass_score ?? 70) ? "text-primary" : "text-destructive"}`}>{finalScore}%</div>
                <p className="text-muted-foreground">{correctCount} bonne{correctCount > 1 ? "s" : ""} réponse{correctCount > 1 ? "s" : ""} sur {questions.length}</p>
                <Progress value={finalScore ?? 0} className="h-3" />
                {(finalScore ?? 0) >= (activeQuiz?.pass_score ?? 70) ? <Badge className="bg-primary text-primary-foreground">Réussi ✓</Badge> : <Badge variant="destructive">À retravailler</Badge>}
              </CardContent>
            </Card>

            {/* Revision plan for failed quizzes */}
            {(finalScore ?? 0) < (activeQuiz?.pass_score ?? 70) && attemptId && (
              <RevisionPlan
                score={finalScore ?? 0}
                passScore={activeQuiz?.pass_score ?? 70}
                questions={questions.map((q, i) => ({
                  id: q.id,
                  prompt: q.prompt,
                  correct: results[i]?.correct ?? false,
                  explanation: q.explanation,
                  module_code: activeQuiz?.module_code,
                }))}
                attemptId={attemptId}
                type="quiz"
                onStartRemediation={(quizId) => {
                  toast.success("Quiz de remédiation créé !");
                  setState("list");
                }}
                onBack={() => setState("list")}
              />
            )}

            {/* Summary for passed quizzes */}
            {(finalScore ?? 0) >= (activeQuiz?.pass_score ?? 70) && (
              <>
                <div className="space-y-2">
                  <h3 className="font-medium text-sm text-muted-foreground">Récapitulatif</h3>
                  {questions.map((q, i) => {
                    const r = results[i];
                    return (
                      <div key={q.id} className={`flex items-start gap-3 p-3 rounded-lg border ${r?.correct ? "border-primary/30" : "border-destructive/30 bg-destructive/5"}`}>
                        {r?.correct ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-primary" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" />}
                        <span className="text-sm flex-1">{q.prompt}</span>
                      </div>
                    );
                  })}
                </div>
                <Button variant="outline" className="w-full" onClick={() => setState("list")}>
                  <RotateCcw className="w-4 h-4 mr-1" /> Retour aux quiz
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
