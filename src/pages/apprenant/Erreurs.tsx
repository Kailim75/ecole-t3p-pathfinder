import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, CheckCircle, XCircle, Flag, RotateCcw, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Choice {
  id: string;
  label: string;
  order_index: number;
}

interface ErrorQuestion {
  question_id: string;
  prompt: string;
  explanation: string | null;
  module_id: string | null;
  module_title: string | null;
  choices: Choice[];
  correct_choice_ids: string[];
  selected_choice_ids: string[];
}

type Mode = "last" | "all" | "flagged";

export default function ApprenantErreurs() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("last");
  const [questions, setQuestions] = useState<ErrorQuestion[]>([]);
  const [playing, setPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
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
    setMode(m);
    const { data, error } = await supabase.rpc("get_user_qcm_errors" as any, { p_mode: m });

    if (error) {
      toast.error("Erreur lors du chargement");
      console.error(error);
      return;
    }

    const items = (Array.isArray(data) ? data : []) as ErrorQuestion[];

    if (items.length === 0) {
      toast.info(m === "flagged" ? "Aucune question marquée" : m === "last" ? "Aucune erreur dans le dernier quiz" : "Aucune erreur trouvée !");
      setQuestions([]);
      return;
    }

    // Shuffle
    setQuestions([...items].sort(() => Math.random() - 0.5));
  };

  const startReview = () => {
    if (questions.length === 0) return;
    setPlaying(true);
    setCurrentIdx(0);
    setSelectedIds(new Set());
    setAnswered(false);
    setCorrectCount(0);
  };

  const handleSelectChoice = (choiceId: string) => {
    if (answered) return;
    const current = questions[currentIdx];
    const maxCorrect = current.correct_choice_ids.length;

    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(choiceId)) {
        next.delete(choiceId);
      } else {
        if (maxCorrect === 1) next.clear();
        next.add(choiceId);
      }
      return next;
    });
  };

  const confirmAnswer = () => {
    if (selectedIds.size === 0) return;
    setAnswered(true);
    const current = questions[currentIdx];
    const correctSet = new Set(current.correct_choice_ids);
    const isCorrect = selectedIds.size === correctSet.size && [...selectedIds].every(id => correctSet.has(id));
    if (isCorrect) setCorrectCount(c => c + 1);
  };

  const nextQuestion = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
      setSelectedIds(new Set());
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

  const done = !playing && currentIdx > 0;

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

        {playing && questions.length > 0 && (() => {
          const current = questions[currentIdx];
          const correctSet = new Set(current.correct_choice_ids);
          const multiAnswer = current.correct_choice_ids.length > 1;

          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline">
                  Question {currentIdx + 1}/{questions.length}
                  {multiAnswer && <span className="ml-1 text-xs">(plusieurs réponses)</span>}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => toggleFlag(current.question_id)}
                  className={flaggedIds.has(current.question_id) ? "text-secondary" : "text-muted-foreground"}
                >
                  <Flag className="w-4 h-4" />
                </Button>
              </div>
              <Progress value={((currentIdx + 1) / questions.length) * 100} className="h-2" />
              {current.module_title && (
                <p className="text-xs text-muted-foreground">Module : {current.module_title}</p>
              )}

              <Card>
                <CardContent className="pt-6 space-y-4">
                  <p className="font-medium leading-relaxed">{current.prompt}</p>
                  <div className="space-y-2">
                    {(current.choices ?? []).map((choice) => {
                      const isSelected = selectedIds.has(choice.id);
                      const isCorrect = correctSet.has(choice.id);
                      let extraClass = "justify-start text-left h-auto py-3 px-4 whitespace-normal w-full";
                      let variant: "outline" | "default" | "destructive" = "outline";

                      if (answered) {
                        if (isCorrect) {
                          extraClass += " border-[hsl(var(--success))] bg-[hsl(var(--success)/0.1)] text-foreground";
                        } else if (isSelected) {
                          variant = "destructive";
                        }
                      } else if (isSelected) {
                        extraClass += " border-primary bg-primary/10";
                      }

                      return (
                        <Button
                          key={choice.id}
                          variant={variant}
                          className={extraClass}
                          onClick={() => handleSelectChoice(choice.id)}
                          disabled={answered}
                        >
                          <span className="mr-2 font-bold text-muted-foreground">
                            {String.fromCharCode(65 + choice.order_index)}.
                          </span>
                          {choice.label}
                          {answered && isCorrect && <CheckCircle className="w-4 h-4 ml-auto shrink-0 text-[hsl(var(--success))]" />}
                          {answered && isSelected && !isCorrect && <XCircle className="w-4 h-4 ml-auto shrink-0" />}
                        </Button>
                      );
                    })}
                  </div>

                  {!answered && (
                    <Button className="w-full" onClick={confirmAnswer} disabled={selectedIds.size === 0}>
                      Valider
                    </Button>
                  )}
                  {answered && current.explanation && (
                    <div className="p-3 rounded-lg bg-accent text-accent-foreground text-sm">
                      <strong>Explication :</strong> {current.explanation}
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
          );
        })()}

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
                <Button className="flex-1" onClick={() => navigate("/apprenant/quiz")}>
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