import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { CheckCircle, ClipboardList } from "lucide-react";

interface PosTest {
  id: string;
  title: string;
  formation_type: string;
}

interface PosQuestion {
  id: string;
  question: string;
  choices: any;
  correct_answer: number;
  explanation: string | null;
  sort_order: number;
}

export default function ApprenantPositionnement() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<PosTest[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [activeTest, setActiveTest] = useState<PosTest | null>(null);
  const [questions, setQuestions] = useState<PosQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showResult, setShowResult] = useState(false);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: profile } = await supabase.from("profiles").select("formation_type").eq("user_id", user.id).single();
      const formation = profile?.formation_type ?? "vtc";

      const [{ data: t }, { data: a }] = await Promise.all([
        supabase.from("positionnement_tests").select("id, title, formation_type").eq("status", "published").eq("formation_type", formation),
        supabase.from("positionnement_attempts").select("*").eq("user_id", user.id),
      ]);
      setTests((t as any[]) ?? []);
      setAttempts((a as any[]) ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const startTest = async (test: PosTest) => {
    const { data } = await supabase.from("positionnement_questions").select("*").eq("test_id", test.id).order("sort_order");
    setQuestions((data as PosQuestion[]) ?? []);
    setActiveTest(test);
    setCurrentIdx(0);
    setAnswers({});
    setShowResult(false);
  };

  const selectAnswer = (questionId: string, answerIdx: number) => {
    setAnswers(prev => ({ ...prev, [questionId]: answerIdx }));
  };

  const finishTest = async () => {
    if (!activeTest || !user) return;
    let correct = 0;
    questions.forEach(q => {
      if (answers[q.id] === q.correct_answer) correct++;
    });
    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    setScore(pct);
    setShowResult(true);

    await supabase.from("positionnement_attempts").insert({
      user_id: user.id,
      test_id: activeTest.id,
      score: pct,
      answers,
      finished_at: new Date().toISOString(),
    } as any);

    toast({ title: `Test terminé : ${pct}%` });
  };

  const getAttempt = (testId: string) => attempts.find(a => a.test_id === testId);

  if (loading) return <AppLayout><div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-32" /></div></AppLayout>;

  if (activeTest && !showResult) {
    const q = questions[currentIdx];
    const choices = Array.isArray(q?.choices) ? q.choices : [];
    return (
      <AppLayout>
        <div className="space-y-6 max-w-2xl mx-auto pb-20 md:pb-0">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">{activeTest.title}</h1>
            <span className="text-sm text-muted-foreground">{currentIdx + 1} / {questions.length}</span>
          </div>
          <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />

          <Card>
            <CardContent className="pt-6 space-y-4">
              <p className="font-medium">{q.question}</p>
              <div className="space-y-2">
                {choices.map((choice: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => selectAnswer(q.id, i)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      answers[q.id] === i ? "border-primary bg-primary/10 text-foreground" : "border-border hover:bg-muted"
                    }`}
                  >
                    <span className="font-medium mr-2">{String.fromCharCode(65 + i)}.</span>{choice}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between">
            <Button variant="outline" disabled={currentIdx === 0} onClick={() => setCurrentIdx(i => i - 1)}>Précédent</Button>
            {currentIdx < questions.length - 1 ? (
              <Button onClick={() => setCurrentIdx(i => i + 1)} disabled={answers[q.id] === undefined}>Suivant</Button>
            ) : (
              <Button onClick={finishTest} disabled={Object.keys(answers).length < questions.length}>Terminer</Button>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  if (showResult) {
    return (
      <AppLayout>
        <div className="space-y-6 max-w-lg mx-auto text-center pb-20 md:pb-0">
          <CheckCircle className="w-16 h-16 mx-auto text-success" />
          <h1 className="text-2xl font-bold">Test terminé !</h1>
          <p className="text-4xl font-bold text-primary">{score}%</p>
          <p className="text-muted-foreground">Votre score de positionnement a été enregistré.</p>
          <Button onClick={() => { setActiveTest(null); setShowResult(false); }}>Retour</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Tests de positionnement</h1>
          <p className="text-muted-foreground">Évaluez votre niveau avant de commencer la formation</p>
        </div>

        {tests.length === 0 ? (
          <Card><CardContent className="pt-6 text-center text-muted-foreground">Aucun test de positionnement disponible pour votre formation.</CardContent></Card>
        ) : tests.map(test => {
          const attempt = getAttempt(test.id);
          return (
            <Card key={test.id}>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <ClipboardList className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{test.title}</p>
                      <p className="text-xs text-muted-foreground">{test.formation_type.toUpperCase()}</p>
                    </div>
                  </div>
                  {attempt ? (
                    <Badge variant="outline" className="bg-success/10 text-success">{attempt.score}% — Terminé</Badge>
                  ) : (
                    <Button size="sm" onClick={() => startTest(test)}>Commencer</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </AppLayout>
  );
}
