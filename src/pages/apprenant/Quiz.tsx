import { useEffect, useState, useCallback } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Brain, CheckCircle, XCircle, Flag, ArrowRight, RotateCcw, Shuffle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

type Formation = "taxi" | "vtc" | "vmdtr";

interface Question {
  id: string;
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string | null;
  submodule_id: string | null;
}

type QuizState = "config" | "playing" | "result";

export default function ApprenantQuiz() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profileFormation, setProfileFormation] = useState<Formation>("vtc");

  // Config state
  const [formation, setFormation] = useState<Formation>("vtc");
  const [modules, setModules] = useState<string[]>([]);
  const [selectedModule, setSelectedModule] = useState<string>("all");
  const [submodules, setSubmodules] = useState<{ id: string; name: string }[]>([]);
  const [selectedSubmodule, setSelectedSubmodule] = useState<string>("all");
  const [questionCount, setQuestionCount] = useState(10);

  // Quiz state
  const [quizState, setQuizState] = useState<QuizState>("config");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [results, setResults] = useState<{ questionId: string; correct: boolean }[]>([]);
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [attemptId, setAttemptId] = useState<string | null>(null);

  // Load profile formation
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("profiles").select("formation_type").eq("user_id", user.id).single();
      if (data?.formation_type) {
        setProfileFormation(data.formation_type as Formation);
        setFormation(data.formation_type as Formation);
      }
      setLoading(false);
    })();
  }, [user]);

  // Load modules when formation changes
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("courses").select("module").eq("formation_type", formation);
      const uniqueModules = [...new Set((data ?? []).map(c => c.module))];
      setModules(uniqueModules);
      setSelectedModule("all");
    })();
  }, [formation]);

  // Load submodules when module changes
  useEffect(() => {
    if (selectedModule === "all") {
      setSubmodules([]);
      setSelectedSubmodule("all");
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("submodules")
        .select("id, name")
        .eq("formation_type", formation)
        .eq("module", selectedModule)
        .order("sort_order");
      setSubmodules(data ?? []);
      setSelectedSubmodule("all");
    })();
  }, [selectedModule, formation]);

  // Load user flags
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("question_flags").select("question_id").eq("user_id", user.id);
      setFlaggedIds(new Set((data ?? []).map(f => f.question_id)));
    })();
  }, [user]);

  const startQuiz = async () => {
    // Fetch questions based on filters
    let query = supabase.from("qcm_questions").select("id, question, options, correct_answer, explanation, submodule_id, exam_id");

    // Filter by formation via exam
    const { data: exams } = await supabase.from("qcm_exams").select("id").eq("formation_type", formation);
    const examIds = (exams ?? []).map(e => e.id);
    if (examIds.length === 0) {
      toast.error("Aucune question disponible pour cette formation");
      return;
    }

    let { data: allQuestions } = await supabase
      .from("qcm_questions")
      .select("id, question, options, correct_answer, explanation, submodule_id, exam_id")
      .in("exam_id", examIds);

    let filtered = allQuestions ?? [];

    // Filter by submodule if selected
    if (selectedSubmodule !== "all") {
      filtered = filtered.filter(q => q.submodule_id === selectedSubmodule);
    }

    if (filtered.length === 0) {
      toast.error("Aucune question trouvée avec ces filtres");
      return;
    }

    // Shuffle and limit
    const shuffled = filtered.sort(() => Math.random() - 0.5).slice(0, questionCount);
    const mapped: Question[] = shuffled.map(q => ({
      id: q.id,
      question: q.question,
      options: Array.isArray(q.options) ? (q.options as string[]) : [],
      correct_answer: q.correct_answer,
      explanation: q.explanation,
      submodule_id: q.submodule_id,
    }));

    setQuestions(mapped);
    setCurrentIdx(0);
    setSelectedAnswer(null);
    setAnswered(false);
    setResults([]);
    setQuizState("playing");
  };

  const handleAnswer = (idx: number) => {
    if (answered) return;
    setSelectedAnswer(idx);
    setAnswered(true);
    const correct = idx === questions[currentIdx].correct_answer;
    setResults(prev => [...prev, { questionId: questions[currentIdx].id, correct }]);
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
      setSelectedAnswer(null);
      setAnswered(false);
    } else {
      finishQuiz();
    }
  };

  const finishQuiz = async () => {
    setQuizState("result");
    if (!user) return;

    const correctCount = results.filter(r => r.correct).length;
    // Also count the current one if not yet in results
    const finalResults = results;
    const score = Math.round((finalResults.filter(r => r.correct).length / questions.length) * 100);

    const answers: Record<string, number> = {};
    finalResults.forEach((r, i) => {
      answers[questions[i].id] = r.correct ? 1 : 0;
    });

    // Find an exam_id for the attempt (use first question's exam)
    const { data: qData } = await supabase.from("qcm_questions").select("exam_id").eq("id", questions[0].id).single();

    const { data: attempt } = await supabase.from("qcm_attempts").insert({
      user_id: user.id,
      exam_id: qData?.exam_id ?? questions[0].id,
      score,
      correct_answers: finalResults.filter(r => r.correct).length,
      total_questions: questions.length,
      completed_at: new Date().toISOString(),
      answers,
      module: selectedModule !== "all" ? selectedModule : null,
      submodule_id: selectedSubmodule !== "all" ? selectedSubmodule : null,
      mode: "quiz",
    }).select("id").single();

    if (attempt) setAttemptId(attempt.id);
  };

  const toggleFlag = async (questionId: string) => {
    if (!user) return;
    const isFlagged = flaggedIds.has(questionId);
    if (isFlagged) {
      await supabase.from("question_flags").delete().eq("user_id", user.id).eq("question_id", questionId);
      setFlaggedIds(prev => { const n = new Set(prev); n.delete(questionId); return n; });
    } else {
      await supabase.from("question_flags").upsert(
        { user_id: user.id, question_id: questionId },
        { onConflict: "user_id,question_id" }
      );
      setFlaggedIds(prev => new Set(prev).add(questionId));
    }
  };

  if (loading) {
    return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;
  }

  const correctCount = results.filter(r => r.correct).length;
  const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Brain className="w-6 h-6 text-primary" /> Entraînement Quiz
          </h1>
          <p className="text-muted-foreground text-sm">Testez vos connaissances par module et sous-module</p>
        </div>

        {quizState === "config" && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Configurer le quiz</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block">Formation</label>
                <Select value={formation} onValueChange={(v) => setFormation(v as Formation)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="taxi">Taxi</SelectItem>
                    <SelectItem value="vtc">VTC</SelectItem>
                    <SelectItem value="vmdtr">VMDTR</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Module</label>
                <Select value={selectedModule} onValueChange={setSelectedModule}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les modules</SelectItem>
                    {modules.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {submodules.length > 0 && (
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Sous-module</label>
                  <Select value={selectedSubmodule} onValueChange={setSelectedSubmodule}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tous</SelectItem>
                      {submodules.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <label className="text-sm font-medium mb-1.5 block">Nombre de questions</label>
                <div className="flex gap-2">
                  {[10, 20, 50].map(n => (
                    <Button
                      key={n}
                      variant={questionCount === n ? "default" : "outline"}
                      size="sm"
                      onClick={() => setQuestionCount(n)}
                    >
                      {n}
                    </Button>
                  ))}
                </div>
              </div>

              <Button className="w-full" onClick={startQuiz}>
                <Shuffle className="w-4 h-4 mr-2" /> Lancer le quiz
              </Button>
            </CardContent>
          </Card>
        )}

        {quizState === "playing" && questions.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="outline">Question {currentIdx + 1}/{questions.length}</Badge>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{correctCount}/{results.length} correct</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => toggleFlag(questions[currentIdx].id)}
                  className={flaggedIds.has(questions[currentIdx].id) ? "text-secondary" : "text-muted-foreground"}
                >
                  <Flag className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />

            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="font-medium text-base leading-relaxed">{questions[currentIdx].question}</p>

                <div className="space-y-2">
                  {questions[currentIdx].options.map((opt, idx) => {
                    let variant: "outline" | "default" | "destructive" = "outline";
                    let extraClass = "justify-start text-left h-auto py-3 px-4 whitespace-normal";

                    if (answered) {
                      if (idx === questions[currentIdx].correct_answer) {
                        extraClass += " border-[hsl(var(--success))] bg-[hsl(var(--success)/0.1)] text-foreground";
                      } else if (idx === selectedAnswer && idx !== questions[currentIdx].correct_answer) {
                        variant = "destructive";
                      }
                    } else if (idx === selectedAnswer) {
                      variant = "default";
                    }

                    return (
                      <Button
                        key={idx}
                        variant={variant}
                        className={`w-full ${extraClass}`}
                        onClick={() => handleAnswer(idx)}
                        disabled={answered}
                      >
                        <span className="mr-2 font-bold text-muted-foreground">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                        {answered && idx === questions[currentIdx].correct_answer && <CheckCircle className="w-4 h-4 ml-auto shrink-0 text-[hsl(var(--success))]" />}
                        {answered && idx === selectedAnswer && idx !== questions[currentIdx].correct_answer && <XCircle className="w-4 h-4 ml-auto shrink-0" />}
                      </Button>
                    );
                  })}
                </div>

                {answered && questions[currentIdx].explanation && (
                  <div className="p-3 rounded-lg bg-accent text-accent-foreground text-sm">
                    <strong>Explication :</strong> {questions[currentIdx].explanation}
                  </div>
                )}

                {answered && (
                  <Button className="w-full" onClick={nextQuestion}>
                    {currentIdx < questions.length - 1 ? (
                      <>Suivant <ArrowRight className="w-4 h-4 ml-1" /></>
                    ) : (
                      "Voir les résultats"
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {quizState === "result" && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 text-center space-y-4">
                <div className={`text-5xl font-bold ${score >= 70 ? "text-[hsl(var(--success))]" : score >= 50 ? "text-[hsl(var(--warning))]" : "text-destructive"}`}>
                  {score}%
                </div>
                <p className="text-muted-foreground">
                  {correctCount} bonne{correctCount > 1 ? "s" : ""} réponse{correctCount > 1 ? "s" : ""} sur {questions.length}
                </p>
                <Progress value={score} className="h-3" />

                {score >= 70 ? (
                  <Badge className="bg-[hsl(var(--success))] text-[hsl(var(--success-foreground))]">Réussi ✓</Badge>
                ) : (
                  <Badge variant="destructive">À retravailler</Badge>
                )}
              </CardContent>
            </Card>

            <div className="space-y-2">
              <h3 className="font-medium text-sm text-muted-foreground">Récapitulatif</h3>
              {questions.map((q, i) => {
                const r = results[i];
                return (
                  <div key={q.id} className={`flex items-start gap-3 p-3 rounded-lg border ${r?.correct ? "border-[hsl(var(--success)/0.3)]" : "border-destructive/30 bg-destructive/5"}`}>
                    {r?.correct ? <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-[hsl(var(--success))]" /> : <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-destructive" />}
                    <span className="text-sm flex-1">{q.question}</span>
                    <Button variant="ghost" size="icon" className="shrink-0" onClick={() => toggleFlag(q.id)}>
                      <Flag className={`w-3.5 h-3.5 ${flaggedIds.has(q.id) ? "text-secondary fill-secondary" : "text-muted-foreground"}`} />
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setQuizState("config")}>
                <RotateCcw className="w-4 h-4 mr-1" /> Nouveau quiz
              </Button>
              <Button className="flex-1" onClick={() => { window.location.href = "/apprenant/erreurs"; }}>
                Revoir mes erreurs
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
