import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, BarChart3, FileText, Send } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { downloadCSV } from "@/lib/exports";

interface EvalForm {
  id: string;
  key: string;
  title: string;
  status: string;
  questions: any[];
  cohort_id: string | null;
  version: number;
  created_at: string;
}

interface EvalResponse {
  id: string;
  form_id: string;
  user_id: string;
  answers: any;
  score_summary: any;
  submitted_at: string;
}

const keyLabels: Record<string, string> = { hot: "À chaud", cold: "À froid", trainer: "Formateur", course: "Cours" };

export default function AdminEvaluations() {
  const { user } = useAuth();
  const [forms, setForms] = useState<EvalForm[]>([]);
  const [responses, setResponses] = useState<EvalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedForm, setSelectedForm] = useState<string | null>(null);
  const [newForm, setNewForm] = useState({ title: "", key: "hot", questions: "" });

  const fetchData = async () => {
    setLoading(true);
    const [fRes, rRes] = await Promise.all([
      supabase.from("evaluation_forms").select("*").order("created_at", { ascending: false }),
      supabase.from("evaluation_responses").select("*"),
    ]);
    if (fRes.data) setForms(fRes.data as EvalForm[]);
    if (rRes.data) setResponses(rRes.data as EvalResponse[]);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const createForm = async () => {
    let questions: any[] = [];
    try {
      questions = newForm.questions ? JSON.parse(newForm.questions) : [
        { type: "rating", label: "Satisfaction globale", min: 1, max: 5 },
        { type: "rating", label: "Qualité du formateur", min: 1, max: 5 },
        { type: "text", label: "Commentaires" },
      ];
    } catch { toast({ title: "JSON invalide pour les questions", variant: "destructive" }); return; }

    const { error } = await supabase.from("evaluation_forms").insert({
      title: newForm.title,
      key: newForm.key,
      questions,
      status: "draft",
      created_by: user?.id,
    });
    if (error) { toast({ title: "Erreur", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Formulaire créé" });
    setShowCreate(false);
    setNewForm({ title: "", key: "hot", questions: "" });
    fetchData();
  };

  const toggleStatus = async (form: EvalForm) => {
    const newStatus = form.status === "published" ? "draft" : "published";
    await supabase.from("evaluation_forms").update({ status: newStatus }).eq("id", form.id);
    toast({ title: newStatus === "published" ? "Publié" : "Dépublié" });
    fetchData();
  };

  const getResponseCount = (formId: string) => responses.filter(r => r.form_id === formId).length;

  const getAverageScore = (formId: string) => {
    const formResponses = responses.filter(r => r.form_id === formId);
    if (formResponses.length === 0) return null;
    const scores = formResponses.map(r => {
      const summary = r.score_summary as any;
      return summary?.average || 0;
    }).filter(s => s > 0);
    if (scores.length === 0) return null;
    return (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
  };

  const exportResponses = (formId: string) => {
    const form = forms.find(f => f.id === formId);
    const formResponses = responses.filter(r => r.form_id === formId);
    const rows = formResponses.map(r => ({
      user_id: r.user_id,
      submitted_at: format(new Date(r.submitted_at), "dd/MM/yyyy HH:mm"),
      answers: JSON.stringify(r.answers),
      average: (r.score_summary as any)?.average || "",
    }));
    downloadCSV(rows, `evaluation_${form?.title || formId}`);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Évaluations</h1>
            <p className="text-muted-foreground">Formulaires de satisfaction et évaluations Qualiopi</p>
          </div>
          <Dialog open={showCreate} onOpenChange={setShowCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Nouveau formulaire</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Créer un formulaire</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>Titre</Label><Input value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} placeholder="Évaluation à chaud — Promo Taxi 2026" /></div>
                <div><Label>Type</Label>
                  <Select value={newForm.key} onValueChange={v => setNewForm(f => ({ ...f, key: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(keyLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Questions (JSON, optionnel — template par défaut si vide)</Label>
                  <Textarea value={newForm.questions} onChange={e => setNewForm(f => ({ ...f, questions: e.target.value }))} rows={4} placeholder='[{"type":"rating","label":"...","min":1,"max":5}]' />
                </div>
                <Button onClick={createForm} className="w-full">Créer</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Tabs defaultValue="forms">
          <TabsList>
            <TabsTrigger value="forms">Formulaires</TabsTrigger>
            <TabsTrigger value="responses">Réponses</TabsTrigger>
          </TabsList>

          <TabsContent value="forms" className="space-y-4">
            {loading ? (
              <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : forms.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-muted-foreground"><FileText className="w-12 h-12 mx-auto mb-4 opacity-50" /><p>Aucun formulaire</p></CardContent></Card>
            ) : (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Titre</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Questions</TableHead>
                      <TableHead>Réponses</TableHead>
                      <TableHead>Moyenne</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {forms.map(f => (
                      <TableRow key={f.id}>
                        <TableCell className="font-medium">{f.title}</TableCell>
                        <TableCell><Badge variant="outline">{keyLabels[f.key] || f.key}</Badge></TableCell>
                        <TableCell><Badge variant={f.status === "published" ? "default" : "secondary"}>{f.status === "published" ? "Publié" : "Brouillon"}</Badge></TableCell>
                        <TableCell>{(f.questions as any[])?.length || 0}</TableCell>
                        <TableCell>{getResponseCount(f.id)}</TableCell>
                        <TableCell>{getAverageScore(f.id) || "—"}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button size="sm" variant="outline" onClick={() => toggleStatus(f)}>{f.status === "published" ? "Dépublier" : "Publier"}</Button>
                            <Button size="sm" variant="outline" onClick={() => exportResponses(f.id)}>CSV</Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="responses" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-lg flex items-center gap-2"><BarChart3 className="w-5 h-5" />Résumé des réponses</CardTitle></CardHeader>
              <CardContent>
                {forms.filter(f => getResponseCount(f.id) > 0).length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">Aucune réponse reçue pour le moment</p>
                ) : (
                  <div className="space-y-4">
                    {forms.filter(f => getResponseCount(f.id) > 0).map(f => (
                      <div key={f.id} className="flex items-center justify-between p-3 rounded-lg border">
                        <div>
                          <p className="font-medium">{f.title}</p>
                          <p className="text-sm text-muted-foreground">{getResponseCount(f.id)} réponse(s) — Moyenne: {getAverageScore(f.id) || "N/A"}/5</p>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => exportResponses(f.id)}>Export CSV</Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
