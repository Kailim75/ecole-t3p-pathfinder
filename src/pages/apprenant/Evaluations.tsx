import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Check, Star } from "lucide-react";

interface EvalForm {
  id: string;
  key: string;
  title: string;
  questions: any[];
}

const keyLabels: Record<string, string> = { hot: "À chaud", cold: "À froid", trainer: "Formateur", course: "Cours" };

export default function ApprenantEvaluations() {
  const { user } = useAuth();
  const [forms, setForms] = useState<EvalForm[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [activeForm, setActiveForm] = useState<EvalForm | null>(null);
  const [answers, setAnswers] = useState<Record<number, any>>({});

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const [fRes, rRes] = await Promise.all([
        supabase.from("evaluation_forms").select("id, key, title, questions").eq("status", "published"),
        supabase.from("evaluation_responses").select("form_id").eq("user_id", user.id),
      ]);
      if (fRes.data) setForms(fRes.data as EvalForm[]);
      if (rRes.data) setCompletedIds(new Set(rRes.data.map(r => r.form_id)));
      setLoading(false);
    };
    fetch();
  }, [user]);

  const submit = async () => {
    if (!activeForm || !user) return;
    const questions = activeForm.questions as any[];
    // Calculate score for rating questions
    const ratings = questions.filter((q: any, i: number) => q.type === "rating" && typeof answers[i] === "number");
    const average = ratings.length > 0 ? ratings.reduce((sum: number, q: any, _: number) => {
      const idx = questions.indexOf(q);
      return sum + (answers[idx] || 0);
    }, 0) / ratings.length : null;

    const { error } = await supabase.from("evaluation_responses").insert({
      form_id: activeForm.id,
      user_id: user.id,
      answers: answers as any,
      score_summary: { average, total_ratings: ratings.length } as any,
    });
    if (error) {
      if (error.code === "23505") { toast({ title: "Déjà soumis" }); }
      else { toast({ title: "Erreur", description: error.message, variant: "destructive" }); }
      return;
    }
    toast({ title: "Évaluation soumise ✓", description: "Merci pour votre retour !" });
    setCompletedIds(s => new Set([...s, activeForm.id]));
    setActiveForm(null);
    setAnswers({});
  };

  const todo = forms.filter(f => !completedIds.has(f.id));
  const done = forms.filter(f => completedIds.has(f.id));

  if (loading) return <AppLayout><div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div></AppLayout>;

  if (activeForm) {
    const questions = activeForm.questions as any[];
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <Button variant="ghost" onClick={() => { setActiveForm(null); setAnswers({}); }}>← Retour</Button>
            <h1 className="text-2xl font-bold mt-2">{activeForm.title}</h1>
            <Badge variant="outline">{keyLabels[activeForm.key]}</Badge>
          </div>
          {questions.map((q: any, i: number) => (
            <Card key={i}>
              <CardContent className="py-4 space-y-3">
                <p className="font-medium">{q.label}</p>
                {q.type === "rating" && (
                  <div className="flex gap-2">
                    {[1,2,3,4,5].map(v => (
                      <Button key={v} variant={answers[i] === v ? "default" : "outline"} size="sm" onClick={() => setAnswers(a => ({ ...a, [i]: v }))} className="w-10 h-10">
                        {answers[i] >= v ? <Star className="w-4 h-4 fill-current" /> : <Star className="w-4 h-4" />}
                      </Button>
                    ))}
                  </div>
                )}
                {q.type === "text" && (
                  <Textarea value={answers[i] || ""} onChange={e => setAnswers(a => ({ ...a, [i]: e.target.value }))} placeholder="Votre réponse..." />
                )}
              </CardContent>
            </Card>
          ))}
          <Button onClick={submit} className="w-full" size="lg">Soumettre l'évaluation</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Mes évaluations</h1>
          <p className="text-muted-foreground">Formulaires de satisfaction à compléter</p>
        </div>

        {todo.length === 0 && done.length === 0 && (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><FileText className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Aucune évaluation disponible</p></CardContent></Card>
        )}

        {todo.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">À compléter</h2>
            {todo.map(f => (
              <Card key={f.id} className="border-primary/30">
                <CardContent className="py-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold">{f.title}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline">{keyLabels[f.key]}</Badge>
                      <span className="text-sm text-muted-foreground">{(f.questions as any[]).length} question(s)</span>
                    </div>
                  </div>
                  <Button onClick={() => setActiveForm(f)}>Répondre</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {done.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-muted-foreground">Complétées</h2>
            {done.map(f => (
              <Card key={f.id} className="opacity-70">
                <CardContent className="py-3 flex items-center justify-between">
                  <span className="font-medium">{f.title}</span>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"><Check className="w-3 h-3 mr-1" />Soumis</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
