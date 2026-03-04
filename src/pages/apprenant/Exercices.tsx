import { useEffect, useState, useRef } from "react";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, FileText, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface ExerciceRow {
  exercise_id: string;
  title: string;
  status: "non_soumis" | "en_attente" | "corrigé";
  grade: number | null;
  feedback: string | null;
  file_url: string | null;
}

export default function ApprenantExercices() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [exercices, setExercices] = useState<ExerciceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data: exercises } = await supabase.from("exercises").select("id, title");
      const { data: subs } = await supabase
        .from("exercise_submissions")
        .select("exercise_id, status, grade, feedback, file_url")
        .eq("user_id", user.id);

      const subMap = new Map((subs ?? []).map((s) => [s.exercise_id, s]));

      const list: ExerciceRow[] = (exercises ?? []).map((ex) => {
        const sub = subMap.get(ex.id);
        return {
          exercise_id: ex.id,
          title: ex.title,
          status: sub ? (sub.status as any) : "non_soumis",
          grade: sub?.grade ?? null,
          feedback: sub?.feedback ?? null,
          file_url: sub?.file_url ?? null,
        };
      });
      setExercices(list);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const handleUpload = async (exerciseId: string, file: File) => {
    if (!user) return;
    setUploading(exerciseId);

    const ext = file.name.split(".").pop();
    const path = `${user.id}/${exerciseId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("submissions")
      .upload(path, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Erreur d'upload", description: uploadError.message, variant: "destructive" });
      setUploading(null);
      return;
    }

    // Create submission record
    const { error: subError } = await supabase.from("exercise_submissions").insert({
      exercise_id: exerciseId,
      user_id: user.id,
      file_url: path,
      status: "en_attente",
    });

    if (subError) {
      toast({ title: "Erreur", description: subError.message, variant: "destructive" });
    } else {
      toast({ title: "Exercice envoyé !" });
      // Refresh
      setExercices((prev) =>
        prev.map((e) =>
          e.exercise_id === exerciseId ? { ...e, status: "en_attente", file_url: path } : e
        )
      );
    }
    setUploading(null);
  };

  const triggerUpload = (exerciseId: string) => {
    setUploadTarget(exerciseId);
    fileInputRef.current?.click();
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && uploadTarget) {
      handleUpload(uploadTarget, file);
    }
    e.target.value = "";
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 pb-20 md:pb-0">
          <Skeleton className="h-8 w-48" />
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 pb-20 md:pb-0">
        <div>
          <h1 className="text-2xl font-bold">Mes exercices</h1>
          <p className="text-muted-foreground">Envoyez vos travaux et consultez vos notes</p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.docx"
          className="hidden"
          onChange={onFileChange}
        />

        {exercices.length === 0 ? (
          <Card><CardContent className="pt-5 pb-4"><p className="text-sm text-muted-foreground">Aucun exercice disponible</p></CardContent></Card>
        ) : (
          <div className="space-y-4">
            {exercices.map((ex) => (
              <Card key={ex.exercise_id}>
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary" />
                      <h3 className="font-medium">{ex.title}</h3>
                    </div>
                    <Badge
                      variant={ex.status === "corrigé" ? "default" : ex.status === "en_attente" ? "secondary" : "outline"}
                    >
                      {ex.status === "corrigé" ? "Corrigé" : ex.status === "en_attente" ? "En attente" : "Non soumis"}
                    </Badge>
                  </div>

                  {ex.status === "non_soumis" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => triggerUpload(ex.exercise_id)}
                      disabled={uploading === ex.exercise_id}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {uploading === ex.exercise_id ? "Envoi..." : "Envoyer mon travail"}
                    </Button>
                  )}

                  {ex.status === "corrigé" && (
                    <div className="space-y-2 mt-3 p-3 bg-muted rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Note</span>
                        <span className="font-bold text-lg">{ex.grade}/20</span>
                      </div>
                      {ex.feedback && (
                        <div className="flex items-start gap-2">
                          <MessageSquare className="w-4 h-4 text-muted-foreground mt-0.5" />
                          <p className="text-sm text-muted-foreground">{ex.feedback}</p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
