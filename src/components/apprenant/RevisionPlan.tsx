import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { XCircle, BookOpen, Brain, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface RevisionPlanProps {
  score: number;
  passScore: number;
  questions: { id: string; prompt: string; correct: boolean; explanation: string | null; module_code?: string }[];
  attemptId: string;
  type: "quiz" | "exam";
  onStartRemediation?: (quizId: string) => void;
  onBack: () => void;
}

export default function RevisionPlan({ score, passScore, questions, attemptId, type, onStartRemediation, onBack }: RevisionPlanProps) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const incorrectQuestions = questions.filter(q => !q.correct);
  const moduleSet = new Set(incorrectQuestions.map(q => q.module_code).filter(Boolean));

  const handleCreateRemediation = async () => {
    setCreating(true);
    try {
      const { data, error } = await supabase.rpc("create_remediation_quiz", {
        p_from_attempt_id: attemptId,
        p_count: 10,
      });
      if (error) { toast.error(error.message); return; }
      if (data && onStartRemediation) {
        onStartRemediation(data as string);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Brain className="w-5 h-5 text-destructive" />
            Plan de révision
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 rounded-lg bg-destructive/10 text-sm">
            Score obtenu : <strong>{score}%</strong> (minimum requis : {passScore}%). Travaillez les points ci-dessous pour progresser.
          </div>

          {/* Modules to review */}
          {moduleSet.size > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Modules à revoir :</p>
              <div className="flex flex-wrap gap-2">
                {Array.from(moduleSet).map(code => (
                  <Badge key={code} variant="outline" className="cursor-pointer" onClick={() => navigate("/apprenant/modules")}>
                    <BookOpen className="w-3 h-3 mr-1" /> {code}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Incorrect questions */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Questions ratées ({incorrectQuestions.length}) :</p>
            {incorrectQuestions.slice(0, 8).map((q, i) => (
              <div key={q.id} className="p-3 rounded-lg border border-destructive/20 bg-destructive/5 space-y-1">
                <div className="flex items-start gap-2">
                  <XCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                  <p className="text-sm">{q.prompt}</p>
                </div>
                {q.explanation && (
                  <p className="text-xs text-muted-foreground ml-6">💡 {q.explanation}</p>
                )}
              </div>
            ))}
            {incorrectQuestions.length > 8 && (
              <p className="text-xs text-muted-foreground text-center">+ {incorrectQuestions.length - 8} autres questions</p>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => navigate("/apprenant/modules")}>
              <BookOpen className="w-4 h-4 mr-1" /> Revoir les cours
            </Button>
            {type === "quiz" && (
              <Button onClick={handleCreateRemediation} disabled={creating}>
                <RotateCcw className="w-4 h-4 mr-1" /> {creating ? "Création…" : "Quiz remédiation"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Button variant="ghost" className="w-full" onClick={onBack}>
        Retour
      </Button>
    </div>
  );
}
