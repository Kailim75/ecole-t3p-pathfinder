import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileText, Send, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface Submission {
  id: string;
  student_name: string;
  exercise_title: string;
  submitted_at: string;
  status: string;
  grade: number | null;
  feedback: string | null;
}

export default function FormateurCorrections() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchSubmissions = async () => {
    // Get submissions
    const { data: subs } = await supabase
      .from("exercise_submissions")
      .select("id, user_id, exercise_id, submitted_at, status, grade, feedback")
      .order("submitted_at", { ascending: false });

    if (!subs || subs.length === 0) {
      setSubmissions([]);
      setLoading(false);
      return;
    }

    // Get exercise titles
    const exerciseIds = [...new Set(subs.map((s) => s.exercise_id))];
    const { data: exercises } = await supabase
      .from("exercises")
      .select("id, title")
      .in("id", exerciseIds);
    const exerciseMap = new Map((exercises ?? []).map((e) => [e.id, e.title]));

    // Get student profiles
    const userIds = [...new Set(subs.map((s) => s.user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, first_name, last_name")
      .in("user_id", userIds);
    const profileMap = new Map(
      (profiles ?? []).map((p) => [p.user_id, `${p.first_name} ${p.last_name}`.trim() || "Sans nom"])
    );

    const now = new Date();
    const list: Submission[] = subs.map((s) => {
      const submittedAt = new Date(s.submitted_at);
      const diffHours = Math.floor((now.getTime() - submittedAt.getTime()) / (1000 * 60 * 60));
      const timeAgo =
        diffHours < 1
          ? "Il y a quelques minutes"
          : diffHours < 24
          ? `Il y a ${diffHours}h`
          : `Il y a ${Math.floor(diffHours / 24)} jour(s)`;

      return {
        id: s.id,
        student_name: profileMap.get(s.user_id) ?? "Inconnu",
        exercise_title: exerciseMap.get(s.exercise_id) ?? "Exercice inconnu",
        submitted_at: timeAgo,
        status: s.status,
        grade: s.grade,
        feedback: s.feedback,
      };
    });

    setSubmissions(list);
    setLoading(false);
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const handleSubmitGrade = async (submissionId: string) => {
    const grade = parseFloat(grades[submissionId] ?? "");
    const feedback = feedbacks[submissionId] ?? "";

    if (isNaN(grade) || grade < 0 || grade > 20) {
      toast({ title: "Erreur", description: "La note doit être entre 0 et 20", variant: "destructive" });
      return;
    }

    setSubmitting(submissionId);
    const { error } = await supabase
      .from("exercise_submissions")
      .update({
        grade,
        feedback: feedback || null,
        status: "corrigé",
        graded_at: new Date().toISOString(),
        graded_by: user?.id ?? null,
      } as any)
      .eq("id", submissionId);

    if (error) {
      toast({ title: "Erreur", description: "Impossible d'enregistrer la correction", variant: "destructive" });
    } else {
      toast({ title: "Correction envoyée", description: "La note a été enregistrée avec succès" });
      await fetchSubmissions();
    }
    setSubmitting(null);
  };

  const pending = submissions.filter((s) => s.status === "en_attente");
  const graded = submissions.filter((s) => s.status !== "en_attente");

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Corrections</h1>
          <p className="text-muted-foreground">
            {loading ? "Chargement..." : `${pending.length} exercice(s) en attente`}
          </p>
        </div>

        {!loading && pending.length === 0 && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <p className="text-sm text-muted-foreground">Aucune correction en attente 🎉</p>
            </CardContent>
          </Card>
        )}

        <div className="space-y-4">
          {pending.map((sub) => (
            <Card key={sub.id}>
              <CardContent className="pt-5 pb-4 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-secondary" />
                    </div>
                    <div>
                      <p className="font-medium">{sub.exercise_title}</p>
                      <p className="text-sm text-muted-foreground">
                        {sub.student_name} · {sub.submitted_at}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary">En attente</Badge>
                </div>

                <div className="bg-muted rounded-lg p-4 space-y-3">
                  <div className="space-y-2">
                    <Label>Note (/20)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={20}
                      placeholder="15"
                      className="w-24"
                      value={grades[sub.id] ?? ""}
                      onChange={(e) => setGrades((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Commentaire</Label>
                    <Textarea
                      placeholder="Votre retour sur le travail..."
                      rows={2}
                      value={feedbacks[sub.id] ?? ""}
                      onChange={(e) => setFeedbacks((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleSubmitGrade(sub.id)}
                    disabled={submitting === sub.id}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {submitting === sub.id ? "Envoi..." : "Envoyer la correction"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {graded.length > 0 && (
          <>
            <h2 className="text-lg font-semibold mt-6">Déjà corrigés</h2>
            <div className="space-y-3">
              {graded.map((sub) => (
                <Card key={sub.id}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                          <CheckCircle className="w-5 h-5 text-success" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{sub.exercise_title}</p>
                          <p className="text-xs text-muted-foreground">
                            {sub.student_name} · {sub.submitted_at}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{sub.grade}/20</p>
                        <Badge className="bg-success text-success-foreground">Corrigé</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
