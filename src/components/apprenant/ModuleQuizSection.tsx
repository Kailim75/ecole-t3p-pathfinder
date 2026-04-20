import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Brain, CheckCircle2, Play, Sparkles, Target, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ModuleQuiz } from "@/hooks/useModulePlayerData";

interface Props {
  quiz: ModuleQuiz;
  allLessonsCompleted: boolean;
}

export default function ModuleQuizSection({ quiz, allLessonsCompleted }: Props) {
  const navigate = useNavigate();
  const quizPassed = quiz.best_score !== null && quiz.best_score >= quiz.pass_score;

  return (
    <Card className={cn(
      "border-2 transition-all",
      quizPassed ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/20" : "border-primary/20 bg-primary/5"
    )}>
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className={cn(
            "w-14 h-14 rounded-2xl flex items-center justify-center shrink-0",
            quizPassed ? "bg-emerald-100 dark:bg-emerald-900/40" : "bg-primary/10"
          )}>
            {quizPassed
              ? <Trophy className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
              : <Brain className="w-7 h-7 text-primary" />
            }
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-bold text-lg">{quiz.title}</h3>
              {quizPassed && (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Réussi
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {quiz.question_count} questions • Score minimum : {quiz.pass_score}%
              {quiz.best_score !== null && ` • Meilleur score : ${quiz.best_score}%`}
              {quiz.attempts > 0 && ` • ${quiz.attempts} tentative${quiz.attempts > 1 ? "s" : ""}`}
            </p>

            {/* Pre-quiz summary */}
            {!quizPassed && allLessonsCompleted && (
              <div className="mt-3 p-3 rounded-lg bg-info/5 border border-info/20">
                <p className="text-sm text-info font-medium flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Toutes les leçons sont terminées ! Vous êtes prêt pour le quiz.
                </p>
              </div>
            )}

            {/* Score display */}
            {quiz.best_score !== null && (
              <div className="flex items-center gap-3 mt-3">
                <div className="px-4 py-2 rounded-xl bg-background border text-center min-w-[70px]">
                  <p className={cn(
                    "text-xl font-extrabold",
                    quiz.best_score >= quiz.pass_score ? "text-emerald-600 dark:text-emerald-400" : "text-secondary"
                  )}>
                    {quiz.best_score}%
                  </p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Score</p>
                </div>
                <div className="px-4 py-2 rounded-xl bg-background border text-center min-w-[70px]">
                  <p className="text-xl font-extrabold">{quiz.attempts}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Essai{quiz.attempts > 1 ? "s" : ""}</p>
                </div>
              </div>
            )}
          </div>

          <Button
            size="lg"
            onClick={() => navigate("/apprenant/quiz")}
            className="gap-2 rounded-xl shadow-md shrink-0"
          >
            {quizPassed ? (
              <><Sparkles className="w-4 h-4" /> Améliorer</>
            ) : quiz.attempts > 0 ? (
              <><Target className="w-4 h-4" /> Retenter</>
            ) : (
              <><Play className="w-4 h-4" /> Commencer</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
