import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Clock, Trophy, ArrowRight, PlayCircle, CheckCircle, XCircle, RotateCcw, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import RevisionPlan from "@/components/apprenant/RevisionPlan";
import { EmptyState } from "@/components/ui/empty-state";

interface ExamRow {
  id: string; title: string; formation_name: string;
  duration_min: number; question_count: number;
  pass_score: number; max_attempts: number;
  best_score: number | null; attempt_count: number;
}

interface Choice { id: string; label: string; is_correct: boolean; }
interface Question { id: string; prompt: string; explanation: string | null; choices: Choice[]; correct_count: number; }

type State = "list" | "playing" | "result";

export default function ApprenantExamens() {
  const { user } = useAuth();
  const examNavigate = useNavigate();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<State>("list");

  const [activeExam, setActiveExam] = useState<ExamRow | null>(null);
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

      const { data: enrollment } = await supabase.from("enrollments").select("formation_id, org_id, formations(name)").eq("id", eid).single();
      if (!enrollment) { setLoading(false); return; }
      const formationName = (enrollment as any).formations?.name ?? "";

      const { data: examData } = await supabase.from("exams" as any).select("id, title, duration_min, question_count, pass_score, max_attempts, is_published").eq("formation_id", enrollment.formation_id).eq("is_published", true);

      const examIds = (examData ?? []).map((e: any) => e.id);
      const { data: attData } = examIds.length ? await supabase.from("exam_attempts" as any).select("exam_id, score, finished_at").eq("user_id", user.id).not("finished_at", "is", null) : { data: [] };

      const list: ExamRow[] = (examData ?? []).map((e: any) => {
        const userAtts = (attData ?? []).filter((a: any) => a.exam_id === e.id);
        const scores = userAtts.map((a: any) => a.score).filter(Boolean) as number[];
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

  const startExam = async (exam: ExamRow) => {
    setActiveExam(exam);
    setCurrentIdx(0); setSelectedIds(new Set()); setAnswered(false); setResults([]); setFinalScore(null);

    // Load questions
    const { data: sets } = await supabase.from("exam_question_sets" as any).select("question_id, order_index").eq("exam_id", exam.id).order("order_index");
    if (!sets?.length) { toast.error("Aucune question dans cet examen"); return; }

    const questionIds = sets.map((s: any) => s.question_id);
    const { data: qData } = await supabase.from("qcm_questions").select("id, prompt, question, explanation").in("id", questionIds);
    const { data: choicesData } = await supabase.from("qcm_choices" as any).select("id, question_id, label, is_correct, order_index").in("question_id", questionIds).order("order_index");

    const choicesByQ = new Map<string, Choice[]>();
    for (const c of choicesData ?? []) {
      const list = choicesByQ.get((c as any).question_id) || [];
      list.push({ id: (c as any).id, label: (c as any).label, is_correct: (c as any).is_correct });
      choicesByQ.set((c as any).question_id, list);
    }

    const orderMap = new Map(sets.map((s: any, i: number) => [s.question_id, i]));
    const qs: Question[] = (qData ?? []).sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)).map(q => {
      const choices = choicesByQ.get(q.id) ?? [];
      return { id: q.id, prompt: (q as any).prompt || q.question, explanation: q.explanation, choices, correct_count: choices.filter(c => c.is_correct).length };
    });
    setQuestions(qs);

    // Use server-side RPC to enforce max_attempts
    try {
      const { data: attId, error } = await supabase.rpc("start_exam_attempt", { p_exam_id: exam.id });
      if (error) { toast.error(error.message); return; }
      setAttemptId(attId);
      setState("playing");
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors du démarrage de l'examen");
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
      setCurrentIdx(prev => prev + 1); setSelectedIds(new Set()); setAnswered(false);
    } else {
      finishExam();
    }
  };

  const finishExam = async () => {
    const correctCount = results.filter(r => r.correct).length;
    const score = Math.round((correctCount / questions.length) * 100);
    setFinalScore(score);
    setState("result");

    if (attemptId) {
      await supabase.from("exam_attempts" as any).update({ score, status: "finished", finished_at: new Date().toISOString(), answers: {} }).eq("id", attemptId);
    }

    // Auto-check certificate eligibility if passed
    if (score >= (activeExam?.pass_score ?? 70)) {
      try {
        const { data: ctx } = await supabase.from("user_training_context").select("active_enrollment_id").eq("user_id", user!.id).maybeSingle();
        const eid = ctx?.active_enrollment_id;
        if (eid) {
          const { data: certResult } = await supabase.rpc("check_and_issue_certificate", { p_enrollment_id: eid });
          const r = certResult as any;
          if (r?.issued) {
            toast.success(`🎓 Certificat ${r.certificate_number} délivré ! Consultez vos certificats.`);
          }
        }
      } catch {}
    }
  };

  const toggleChoice = (choiceId: string, maxSel: number) => {
    if (answered) return;
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(choiceId)) { next.delete(choiceId); }
      else { if (maxSel === 1) next.clear(); else if (next.size >= maxSel) return prev; next.add(choiceId); }
      return next;
    });
  };

  if (loading) return <AppLayout><div className="space-y-6 pb-20 md:pb-0"><Skeleton className="h-8 w-48" />{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div></AppLayout>;

  const correctCount = results.filter(r => r.correct).length;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold">Examens blancs</h1>
          <p className="text-muted-foreground">Entraînez-vous dans les conditions de l'examen</p>
        </div>

        {state === "list" && (
          exams.length === 0 ? (
            <EmptyState
              icon={<Brain className="w-7 h-7 text-muted-foreground" />}
              title="Aucun examen blanc disponible"
              description="Les examens blancs apparaîtront ici une fois publiés par votre formateur. Continuez vos modules en attendant !"
              actionLabel="Voir mes modules"
              onAction={() => examNavigate("/apprenant/modules")}
              actionVariant="outline"
            />
          ) : (
            <div className="space-y-4">
              {exams.map((exam) => {
                const canAttempt = exam.attempt_count < exam.max_attempts;
                const passed = exam.best_score !== null && exam.best_score >= exam.pass_score;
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
                {questions[currentIdx].correct_count > 1 && <p className="text-xs text-muted-foreground">⚡ {questions[currentIdx].correct_count} bonnes réponses attendues</p>}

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
                        {maxSel === 1 ? <div className={`w-4 h-4 rounded-full border-2 shrink-0 ${isSelected ? "border-primary bg-primary" : "border-muted-foreground"}`} /> : <div className={`w-4 h-4 rounded-sm border-2 shrink-0 flex items-center justify-center ${isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"}`}>{isSelected && <CheckCircle className="w-3 h-3" />}</div>}
                        <span className="flex-1 text-sm">{choice.label}</span>
                        {answered && choice.is_correct && <CheckCircle className="w-4 h-4 shrink-0 text-primary" />}
                        {answered && isSelected && !choice.is_correct && <XCircle className="w-4 h-4 shrink-0 text-destructive" />}
                      </button>
                    );
                  })}
                </div>

                {!answered && <Button className="w-full" onClick={handleAnswer} disabled={selectedIds.size === 0}>Valider</Button>}
                {answered && questions[currentIdx].explanation && <div className="p-3 rounded-lg bg-accent text-accent-foreground text-sm"><strong>Explication :</strong> {questions[currentIdx].explanation}</div>}
                {answered && <Button className="w-full" onClick={nextQuestion}>{currentIdx < questions.length - 1 ? <>Suivant <ArrowRight className="w-4 h-4 ml-1" /></> : "Voir les résultats"}</Button>}
              </CardContent>
            </Card>
          </div>
        )}

        {state === "result" && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 text-center space-y-4">
                <div className={`text-5xl font-bold ${(finalScore ?? 0) >= (activeExam?.pass_score ?? 70) ? "text-primary" : "text-destructive"}`}>{finalScore}%</div>
                <p className="text-muted-foreground">{correctCount} bonne{correctCount > 1 ? "s" : ""} réponse{correctCount > 1 ? "s" : ""} sur {questions.length}</p>
                <Progress value={finalScore ?? 0} className="h-3" />
                {(finalScore ?? 0) >= (activeExam?.pass_score ?? 70) ? <Badge className="bg-primary text-primary-foreground">Réussi ✓</Badge> : <Badge variant="destructive">À retravailler</Badge>}
              </CardContent>
            </Card>

            {/* Revision plan for failed exams */}
            {(finalScore ?? 0) < (activeExam?.pass_score ?? 70) && attemptId && (
              <RevisionPlan
                score={finalScore ?? 0}
                passScore={activeExam?.pass_score ?? 70}
                questions={questions.map((q, i) => ({
                  id: q.id,
                  prompt: q.prompt,
                  correct: results[i]?.correct ?? false,
                  explanation: q.explanation,
                }))}
                attemptId={attemptId}
                type="exam"
                onBack={() => setState("list")}
              />
            )}

            {(finalScore ?? 0) >= (activeExam?.pass_score ?? 70) && (
              <Button variant="outline" className="w-full" onClick={() => setState("list")}><RotateCcw className="w-4 h-4 mr-1" /> Retour aux examens</Button>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
