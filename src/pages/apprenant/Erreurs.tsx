import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, CheckCircle, XCircle, Flag, RotateCcw, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Question {
  id: string;
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string | null;
}

type Mode = "last" | "all" | "flagged";

export default function ApprenantErreurs() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("last");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [playing, setPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("question_flags").select("question_id").eq("user_id", user.id);
      setFlaggedIds(new Set((data ?? []).map(f => f.question_id)));
      setLoading(false);
    })();
  }, [user]);

  const loadQuestions = async (m: Mode) => {
    if (!user) return;
    setMode(m);
    let questionIds: string[] = [];

    if (m === "last") {
      // Get last completed attempt
      const { data: lastAttempt } = await supabase
        .from("qcm_attempts")
        .select("answers, exam_id")
        .eq("user_id", user.id)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(1)
        .single();

      if (!lastAttempt?.answers) {
        toast.info("Aucun quiz complété récemment");
        return;
      }

      const answers = lastAttempt.answers as Record<string, number>;
      questionIds = Object.entries(answers).filter(([_, v]) => v === 0).map(([k]) => k);
    } else if (m === "all") {
      // All wrong answers from all attempts
      const { data: attempts } = await supabase
        .from("qcm_attempts")
        .select("answers")
        .eq("user_id", user.id)
        .not("completed_at", "is", null);

      const wrongSet = new Set<string>();
      (attempts ?? []).forEach(a => {
        const ans = a.answers as Record<string, number> | null;
        if (ans) Object.entries(ans).forEach(([k, v]) => { if (v === 0) wrongSet.add(k); });
      });
      questionIds = Array.from(wrongSet);
    } else if (m === "flagged") {
      questionIds = Array.from(flaggedIds);
    }

    if (questionIds.length === 0) {
      toast.info(m === "flagged" ? "Aucune question marquée" : "Aucune erreur trouvée !");
      setQuestions([]);
      return;
    }

    const { data } = await supabase
      .from("qcm_questions")
      .select("id, question, options, correct_answer, explanation")
      .in("id", questionIds);

    const mapped: Question[] = (data ?? []).map(q => ({
      id: q.id,
      question: q.question,
      options: Array.isArray(q.options) ? (q.options as string[]) : [],
      correct_answer: q.correct_answer,
      explanation: q.explanation,
    })).sort(() => Math.random() - 0.5);

    setQuestions(mapped);
  };

  const startReview = () => {
    if (questions.length === 0) return;
    setPlaying(true);
    setCurrentIdx(0);
    setSelectedAnswer(null);
    setAnswered(false);
    setCorrectCount(0);
  };

  const handleAnswer = (idx: number) => {
    if (answered) return;
    setSelectedAnswer(idx);
    setAnswered(true);
    if (idx === questions[currentIdx].correct_answer) setCorrectCount(c => c + 1);
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
      setSelectedAnswer(null);
      setAnswered(false);
    } else {
      setPlaying(false);
    }
  };

  const toggleFlag = async (qId: string) => {
    if (!user) return;
    if (flaggedIds.has(qId)) {
      await supabase.from("question_flags").delete().eq("user_id", user.id).eq("question_id", qId);
      setFlaggedIds(prev => { const n = new Set(prev); n.delete(qId); return n; });
    } else {
      await supabase.from("question_flags").upsert(
        { user_id: user.id, question_id: qId },
        { onConflict: "user_id,question_id" }
      );
      setFlaggedIds(prev => new Set(prev).add(qId));
    }
  };

  if (loading) {
    return <AppLayout><div className="space-y-4 pb-20 md:pb-0"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div></AppLayout>;
  }

  const done = playing === false && currentIdx > 0;

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-secondary" /> Révision des erreurs
          </h1>
          <p className="text-muted-foreground text-sm">Retravaillez vos points faibles</p>
        </div>

        {!playing && !done && (
          <div className="space-y-4">
            <Tabs defaultValue="last" onValueChange={(v) => loadQuestions(v as Mode)}>
              <TabsList className="w-full">
                <TabsTrigger value="last" className="flex-1">Dernier quiz</TabsTrigger>
                <TabsTrigger value="all" className="flex-1">Toutes mes erreurs</TabsTrigger>
                <TabsTrigger value="flagged" className="flex-1">Marquées</TabsTrigger>
              </TabsList>
            </Tabs>

            {questions.length > 0 ? (
              <Card>
                <CardContent className="pt-5 space-y-3">
                  <p className="text-sm text-muted-foreground">
                    <strong>{questions.length}</strong> question{questions.length > 1 ? "s" : ""} à revoir
                  </p>
                  <Button className="w-full" onClick={startReview}>
                    <RotateCcw className="w-4 h-4 mr-2" /> Commencer la révision
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="pt-5">
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Sélectionnez un mode ci-dessus pour charger vos erreurs
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {playing && questions.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge variant="outline">Question {currentIdx + 1}/{questions.length}</Badge>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => toggleFlag(questions[currentIdx].id)}
                className={flaggedIds.has(questions[currentIdx].id) ? "text-secondary" : "text-muted-foreground"}
              >
                <Flag className="w-4 h-4" />
              </Button>
            </div>
            <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />

            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="font-medium leading-relaxed">{questions[currentIdx].question}</p>
                <div className="space-y-2">
                  {questions[currentIdx].options.map((opt, idx) => {
                    let extraClass = "justify-start text-left h-auto py-3 px-4 whitespace-normal w-full";
                    let variant: "outline" | "default" | "destructive" = "outline";
                    if (answered) {
                      if (idx === questions[currentIdx].correct_answer) {
                        extraClass += " border-[hsl(var(--success))] bg-[hsl(var(--success)/0.1)] text-foreground";
                      } else if (idx === selectedAnswer) {
                        variant = "destructive";
                      }
                    }
                    return (
                      <Button key={idx} variant={variant} className={extraClass} onClick={() => handleAnswer(idx)} disabled={answered}>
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
                    {currentIdx < questions.length - 1 ? <>Suivant <ArrowRight className="w-4 h-4 ml-1" /></> : "Voir le résumé"}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {done && (
          <Card>
            <CardContent className="pt-6 text-center space-y-4">
              <div className={`text-4xl font-bold ${correctCount / questions.length >= 0.7 ? "text-[hsl(var(--success))]" : "text-destructive"}`}>
                {correctCount}/{questions.length}
              </div>
              <p className="text-muted-foreground">Bonne{correctCount > 1 ? "s" : ""} réponse{correctCount > 1 ? "s" : ""}</p>
              <Progress value={(correctCount / questions.length) * 100} className="h-3" />
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => { setCurrentIdx(0); setPlaying(false); }}>
                  Retour
                </Button>
                <Button className="flex-1" onClick={() => { window.location.href = "/apprenant/quiz"; }}>
                  Nouveau quiz
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
